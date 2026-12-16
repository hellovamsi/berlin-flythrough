// Optional browser playback. Rendering the score in a worker keeps navigation responsive.
function soundtrack(button, position, isPlaying) {
  let context, buffer, source, origin, pending;
  let enabled = false;

  function stop() {
    if (source) {
      source.stop();
      source.disconnect();
      source = null;
    }
  }

  function sync() {
    stop();
    if (!enabled || !buffer || !isPlaying() || position() >= buffer.duration) return;
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    origin = context.currentTime - position();
    source.start(0, position());
  }

  function prepare() {
    return new Promise((resolve, reject) => {
      const code = compose.toString() + `
        const data = compose();
        postMessage(data, [data.left.buffer, data.right.buffer]);
      `;
      const url = URL.createObjectURL(new Blob([code], {type:'text/javascript'}));
      const worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = ({data}) => {
        worker.terminate();
        buffer = context.createBuffer(2, data.left.length, data.rate);
        buffer.copyToChannel(data.left, 0);
        buffer.copyToChannel(data.right, 1);
        resolve();
      };
      worker.onerror = e => {
        worker.terminate();
        reject(new Error(e.message));
      };
    });
  }

  function display() {
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-busy',String(enabled && !buffer));
    button.title = (enabled ? buffer ? 'Mute music' : 'Preparing music…' : 'Enable music') + ' (M)';
  }

  button.onclick = async () => {
    enabled = !enabled;
    display();
    if (!enabled) return stop();
    try {
      context ??= new AudioContext();
      await context.resume();
      pending ??= prepare();
      await pending;
      sync();
    } catch (error) {
      console.error(error);
      enabled = false;
      pending = null;
    }
    display();
  };
  display();
  return {sync, time: () => source ? context.currentTime - origin : null};
}
