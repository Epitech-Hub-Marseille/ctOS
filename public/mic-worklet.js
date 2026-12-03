// Hands every block of the microphone to the page, which downsamples and sends it. Runs on the audio thread.
class MicrophoneTap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}

registerProcessor("microphone-tap", MicrophoneTap);
