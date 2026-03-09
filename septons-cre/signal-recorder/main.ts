/**
 * Septons Signal Recorder — CRE Workflow
 *
 * Runs on a cron schedule. Each tick:
 *  1. Fetches latest active signals from the Septons API (HTTP capability)
 *  2. Picks the highest-confidence signal; encodes metadata as integers for DON consensus
 *  3. Writes a cryptographically-signed report onchain to SignalRegistry
 *     via CRE consensus + writeReport
 *
 * DON consensus only aggregates numeric values (by design). Platform and
 * direction are encoded as small integers before entering consensus.
 */

import {
	bytesToHex,
	ConsensusAggregationByFields,
	type CronPayload,
	cre,
	getNetwork,
	hexToBase64,
	median,
	Runner,
	type Runtime,
	TxStatus,
} from '@chainlink/cre-sdk'
import { type Address, encodeAbiParameters, parseAbiParameters } from 'viem'
import { z } from 'zod'

// ── Config ─────────────────────────────────────────────────────────────────
const configSchema = z.object({
	schedule:              z.string(),
	septonsApiUrl:         z.string(),
	septonsApiKey:         z.string().optional(),
	signalRegistryAddress: z.string(),
	chainSelectorName:     z.string(),
	gasLimit:              z.string(),
})

type Config = z.infer<typeof configSchema>

// ── Enum encodings (must be stable — used in SignalRegistry.sol) ───────────
const PLATFORMS: Record<string, number> = {
	polymarket:  1,
	kalshi:      2,
	manifold:    3,
	metaculus:   4,
	sxbet:       5,
	azuro:       6,
	limitless:   7,
}
const BULLISH_DIRECTIONS = new Set(['BUY', 'YES', 'BULL', 'OVER'])

// ── Signal shape from API ──────────────────────────────────────────────────
interface Signal {
	id:           string
	platform:     string
	direction:    string
	confidence:   number
	market_title: string | null
}

// ── Consensus data — integers only, DON-compatible ─────────────────────────
interface SignalObservation {
	confidenceBps:  number   // confidence × 10_000 (e.g. 87% → 8700)
	platformCode:   number   // see PLATFORMS map above
	directionCode:  number   // 0 = Bullish, 1 = Bearish
	signalCount:    number   // how many active signals exist (health metric)
}

// ── Fetch top signal, return DON-compatible integers ──────────────────────
const fetchSignalObservation = (runtime: Runtime<Config>): SignalObservation => {
	const config = runtime.config

	runtime.log(`Fetching signals: ${config.septonsApiUrl}/signals?status=active&limit=10`)

	const http = new cre.capabilities.HTTPClient()

	return http
		.sendRequest(
			runtime,
			(send, cfg: Config): SignalObservation => {
				const resp = send.sendRequest({
					method: 'GET',
					url:    `${cfg.septonsApiUrl}/signals?status=active&limit=10`,
				}).result()

				if (resp.statusCode !== 200) {
					throw new Error(`Septons API error: ${resp.statusCode}`)
				}

				const body = JSON.parse(Buffer.from(resp.body).toString('utf-8')) as { signals: Signal[] }

				if (!body.signals || body.signals.length === 0) {
					throw new Error('No active signals')
				}

				const top = body.signals.reduce((best, s) =>
					s.confidence > best.confidence ? s : best,
				)

				return {
					confidenceBps: Math.round(top.confidence * 10000),
					platformCode:  PLATFORMS[top.platform.toLowerCase()] ?? 0,
					directionCode: BULLISH_DIRECTIONS.has(top.direction.toUpperCase()) ? 0 : 1,
					signalCount:   body.signals.length,
				}
			},
			ConsensusAggregationByFields<SignalObservation>({
				confidenceBps: median,
				platformCode:  median,
				directionCode: median,
				signalCount:   median,
			}),
		)(config)
		.result()
}

// ── Write report onchain via CRE ───────────────────────────────────────────
const PLATFORM_NAMES: Record<number, string> = Object.fromEntries(
	Object.entries(PLATFORMS).map(([k, v]) => [v, k]),
)

const writeSignalOnchain = (
	runtime: Runtime<Config>,
	obs: SignalObservation,
): string => {
	const config  = runtime.config
	const platform  = PLATFORM_NAMES[obs.platformCode] ?? 'unknown'
	const direction = obs.directionCode === 0 ? 'Bullish' : 'Bearish'

	runtime.log(
		`Writing onchain: platform=${platform} direction=${direction} confidence=${obs.confidenceBps / 100}% signals=${obs.signalCount}`,
	)

	const network = getNetwork({
		chainFamily:       'evm',
		chainSelectorName:  config.chainSelectorName,
		isTestnet:          true,
	})

	if (!network) throw new Error(`Unknown chain: ${config.chainSelectorName}`)

	const evmClient = new cre.capabilities.EVMClient(network.chainSelector.selector)

	// ABI-encode the 4 uint256 fields — decoded by SignalRegistry.onReport()
	const payload = encodeAbiParameters(
		parseAbiParameters('uint256 confidenceBps, uint256 platformCode, uint256 directionCode, uint256 signalCount'),
		[
			BigInt(obs.confidenceBps),
			BigInt(obs.platformCode),
			BigInt(obs.directionCode),
			BigInt(obs.signalCount),
		],
	)

	const reportResponse = runtime
		.report({
			encodedPayload: hexToBase64(payload),
			encoderName:    'evm',
			signingAlgo:    'ecdsa',
			hashingAlgo:    'keccak256',
		})
		.result()

	const resp = evmClient
		.writeReport(runtime, {
			receiver:  config.signalRegistryAddress as Address,
			report:    reportResponse,
			gasConfig: { gasLimit: config.gasLimit },
		})
		.result()

	if (resp.txStatus !== TxStatus.SUCCESS) {
		throw new Error(`writeReport failed: ${resp.errorMessage ?? resp.txStatus}`)
	}

	const txHash = bytesToHex(resp.txHash ?? new Uint8Array(32))
	runtime.log(`Signal recorded onchain — tx: ${txHash}`)
	return txHash
}

// ── Cron handler ───────────────────────────────────────────────────────────
// Minimum confidence to commit on-chain (basis points).
// Below this threshold the workflow skips — no gas wasted on low-conviction signals.
const MIN_CONFIDENCE_BPS = 7000 // 70%

const onCronTrigger = (runtime: Runtime<Config>, _payload: CronPayload): string => {
	runtime.log('Signal recorder tick')

	const obs = fetchSignalObservation(runtime)

	const platform  = PLATFORM_NAMES[obs.platformCode] ?? 'unknown'
	const direction = obs.directionCode === 0 ? 'Bullish' : 'Bearish'
	runtime.log(
		`Consensus: platform=${platform} direction=${direction} confidence=${obs.confidenceBps / 100}% count=${obs.signalCount}`,
	)

	// Decision gate: only commit high-confidence signals on-chain
	if (obs.confidenceBps < MIN_CONFIDENCE_BPS) {
		runtime.log(
			`Skipping — confidence ${obs.confidenceBps / 100}% below ${MIN_CONFIDENCE_BPS / 100}% threshold. No on-chain write.`,
		)
		return 'skipped:low-confidence'
	}

	runtime.log(`Confidence ${obs.confidenceBps / 100}% meets threshold — committing on-chain`)
	return writeSignalOnchain(runtime, obs)
}

// ── Workflow init ──────────────────────────────────────────────────────────
const initWorkflow = (config: Config) => {
	const cronTrigger = new cre.capabilities.CronCapability()
	return [
		cre.handler(
			cronTrigger.trigger({ schedule: config.schedule }),
			onCronTrigger,
		),
	]
}

// ── Entry ──────────────────────────────────────────────────────────────────
export async function main() {
	const runner = await Runner.newRunner<Config>({ configSchema })
	await runner.run(initWorkflow)
}

main()
