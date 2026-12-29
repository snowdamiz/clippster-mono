/**
 * Build Web Audio API filter nodes from audio effect definitions.
 * Returns a chain of AudioNodes that should be inserted between source and gain.
 */
import type { AudioEffect } from "../../types/audio-effects";

const pitchControls = new WeakMap<AudioNode, AudioBufferSourceNode[]>();
const outputs = new WeakMap<AudioNode, AudioNode>();

export function buildAudioEffectChain(
	ctx: AudioContext,
	effects: AudioEffect[],
): AudioNode[] {
	const nodes: AudioNode[] = [];

	for (const fx of effects) {
		if (!fx.enabled) continue;

		switch (fx.type) {
			case "eq": {
				// 3-band EQ: low shelf, mid peaking, high shelf
				const low = ctx.createBiquadFilter();
				low.type = "lowshelf";
				low.frequency.value = 320;
				low.gain.value = fx.lowGain;
				nodes.push(low);

				const mid = ctx.createBiquadFilter();
				mid.type = "peaking";
				mid.frequency.value = fx.midFreq;
				mid.Q.value = 1;
				mid.gain.value = fx.midGain;
				nodes.push(mid);

				const high = ctx.createBiquadFilter();
				high.type = "highshelf";
				high.frequency.value = 3200;
				high.gain.value = fx.highGain;
				nodes.push(high);
				break;
			}

			case "lowpass": {
				const filter = ctx.createBiquadFilter();
				filter.type = "lowpass";
				filter.frequency.value = fx.frequency;
				filter.Q.value = fx.resonance;
				nodes.push(filter);
				break;
			}

			case "highpass": {
				const filter = ctx.createBiquadFilter();
				filter.type = "highpass";
				filter.frequency.value = fx.frequency;
				filter.Q.value = fx.resonance;
				nodes.push(filter);
				break;
			}

			case "bandpass": {
				const filter = ctx.createBiquadFilter();
				filter.type = "bandpass";
				filter.frequency.value = fx.frequency;
				filter.Q.value = 1 / fx.bandwidth;
				nodes.push(filter);
				break;
			}

			case "noiseReduction": {
				// Approximate noise reduction with a combination of highpass + compressor
				// Real spectral gating would require OfflineAudioContext + FFT
				const hp = ctx.createBiquadFilter();
				hp.type = "highpass";
				hp.frequency.value = 80 + fx.strength * 2; // Higher cutoff = more noise removed
				hp.Q.value = 0.7;
				nodes.push(hp);

				const comp = ctx.createDynamicsCompressor();
				comp.threshold.value = -50 + fx.strength * 0.3;
				comp.knee.value = 30;
				comp.ratio.value = 4;
				comp.attack.value = 0.003;
				comp.release.value = 0.1;
				nodes.push(comp);
				break;
			}

			case "compressor": {
				const comp = ctx.createDynamicsCompressor();
				comp.threshold.value = fx.threshold;
				comp.ratio.value = fx.ratio;
				comp.attack.value = fx.attack / 1000;
				comp.release.value = fx.release / 1000;
				nodes.push(comp);
				break;
			}

			case "bassBoost": {
				const bass = ctx.createBiquadFilter();
				bass.type = "lowshelf";
				bass.frequency.value = fx.frequency;
				bass.gain.value = fx.gain;
				nodes.push(bass);
				break;
			}

			case "vocalEnhance": {
				// Presence boost around 3-5kHz
				const presence = ctx.createBiquadFilter();
				presence.type = "peaking";
				presence.frequency.value = 3500;
				presence.Q.value = 1.5;
				presence.gain.value = fx.presence * 0.08;
				nodes.push(presence);

				// Clarity boost around 8-10kHz
				const clarity = ctx.createBiquadFilter();
				clarity.type = "highshelf";
				clarity.frequency.value = 8000;
				clarity.gain.value = fx.clarity * 0.06;
				nodes.push(clarity);
				break;
			}

			case "telephone": {
				const hp = ctx.createBiquadFilter();
				hp.type = "highpass";
				hp.frequency.value = 300;
				hp.Q.value = 0.7;
				nodes.push(hp);

				const lp = ctx.createBiquadFilter();
				lp.type = "lowpass";
				lp.frequency.value = 3400;
				lp.Q.value = 0.7;
				nodes.push(lp);
				break;
			}

			case "radio": {
				const hp = ctx.createBiquadFilter();
				hp.type = "highpass";
				hp.frequency.value = 500;
				hp.Q.value = 1;
				nodes.push(hp);

				const lp = ctx.createBiquadFilter();
				lp.type = "lowpass";
				lp.frequency.value = 5000;
				lp.Q.value = 1;
				nodes.push(lp);

				const mid = ctx.createBiquadFilter();
				mid.type = "peaking";
				mid.frequency.value = 2000;
				mid.Q.value = 2;
				mid.gain.value = 6;
				nodes.push(mid);
				break;
			}

			case "deesser": {
				// Approximate de-esser with a narrow notch at sibilance frequency
				const notch = ctx.createBiquadFilter();
				notch.type = "peaking";
				notch.frequency.value = fx.frequency;
				notch.Q.value = 5;
				notch.gain.value = fx.threshold * 0.5; // Negative gain to reduce sibilance
				nodes.push(notch);
				break;
			}

			case "limiter": {
				const comp = ctx.createDynamicsCompressor();
				comp.threshold.value = fx.ceiling;
				comp.knee.value = 0;
				comp.ratio.value = 20;
				comp.attack.value = 0.001;
				comp.release.value = 0.01;
				nodes.push(comp);
				break;
			}

      case "reverb":
      case "delay": {
        const input = ctx.createGain(), output = ctx.createGain();
        const wet = ctx.createGain(), dry = ctx.createGain();
        wet.gain.value = fx.mix / 100;
        dry.gain.value = 1 - wet.gain.value;
        input.connect(dry).connect(output);
        const delay = ctx.createDelay(2);
        input.connect(delay);
        if (fx.type === "delay") {
          delay.delayTime.value = fx.time / 1000;
          const feedback = ctx.createGain();
          feedback.gain.value = fx.feedback / 100;
          delay.connect(feedback).connect(delay);
          delay.connect(wet);
        } else {
          delay.delayTime.value = fx.preDelay / 1000;
          const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * fx.decay), ctx.sampleRate);
          for (let c = 0; c < 2; c++) {
            const samples = impulse.getChannelData(c);
            for (let i = 0; i < samples.length; i++)
              samples[i] = (2 * Math.random() - 1) * Math.pow(1 - i / samples.length, 2 + fx.damping / 25);
          }
          const convolver = ctx.createConvolver();
          convolver.buffer = impulse;
          delay.connect(convolver).connect(wet);
        }
        wet.connect(output);
        outputs.set(input, output);
        nodes.push(input);
        break;
      }
      case "pitchShift": {
        if (!fx.semitones) break;
        const input = ctx.createGain(), output = ctx.createGain();
        const dry = ctx.createGain();
        dry.gain.value = 1 - fx.mix / 100;
        input.connect(dry).connect(output);
        const slope = 1 - 2 ** (fx.semitones / 12);
        const period = 0.08 / Math.abs(slope);
        const controls: AudioBufferSourceNode[] = [];
        pitchControls.set(input, controls);
        for (const phase of [0, 0.5]) {
          const delay = ctx.createDelay(0.1), gain = ctx.createGain();
          const envelope = ctx.createBuffer(2, Math.ceil(period * ctx.sampleRate), ctx.sampleRate);
          const ramp = envelope.getChannelData(0), fade = envelope.getChannelData(1);
          for (let i = 0; i < ramp.length; i++) {
            const t = (i / ramp.length + phase) % 1;
            ramp[i] = 0.08 * (slope > 0 ? t : 1 - t);
            fade[i] = Math.sin(t * Math.PI) ** 2 * fx.mix / 100;
          }
          const control = ctx.createBufferSource(), splitter = ctx.createChannelSplitter(2);
          control.buffer = envelope;
          control.loop = true;
          gain.gain.value = 0;
          control.connect(splitter);
          splitter.connect(delay.delayTime, 0);
          splitter.connect(gain.gain, 1);
          input.connect(delay).connect(gain).connect(output);
          controls.push(control);
          control.start();
        }
        outputs.set(input, output);
        nodes.push(input);
        break;
      }
			default:
				break;
		}
	}

	return nodes;
}

/**
 * Connect a chain of AudioNodes in series: source → node1 → node2 → ... → destination
 */
export function connectChain(source: AudioNode, chain: AudioNode[], destination: AudioNode): void {
	if (chain.length === 0) {
		source.connect(destination);
		return;
	}

	const controls = chain.flatMap(node => pitchControls.get(node) ?? []);
	if (controls.length) {
		source.addEventListener("ended", () => {
			for (const control of controls) {
				control.stop();
				control.disconnect();
			}
		}, { once: true });
	}
	source.connect(chain[0]);
	for (let i = 0; i < chain.length - 1; i++) {
		(outputs.get(chain[i]) ?? chain[i]).connect(chain[i + 1]);
	}
	const last = chain[chain.length - 1];
	(outputs.get(last) ?? last).connect(destination);
}
