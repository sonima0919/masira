(token => {
  if (window.__masiraAndroidCleanup) window.__masiraAndroidCleanup();
  const originalPrint = window.print;
  const originalClick = HTMLAnchorElement.prototype.click;
  let download, port;
  function connect(event) {
    if (event.data !== token || !event.ports[0]) return;
    window.removeEventListener("message", connect);
    port = event.ports[0];
    const send = value => port.postMessage(JSON.stringify(value));
    window.print = () => send({ kind: "print" });

    const resolveBlob = async link => {
      try {
        const reply = await fetch(link.href);
        const blob = await reply.blob();
        if (!blob.size || blob.size > 16 * 1024 * 1024) {
          send({ kind: "download-error" });
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => send({ kind: "download-error" });
        reader.onload = () => {
          const bytes = String(reader.result).split(",", 2)[1];
          send({ kind: "download-start", name: link.download, mime: blob.type, size: blob.size });
          for (let offset = 0; offset < bytes.length; offset += 65536) {
            send({ kind: "download-chunk", bytes: bytes.slice(offset, offset + 65536) });
          }
          send({ kind: "download-end" });
        };
        reader.readAsDataURL(blob);
      } catch {
        send({ kind: "download-error" });
      }
    };
    download = event => {
      const link = event.target instanceof Element && event.target.closest("a[download]");
      if (!link || !link.href.startsWith("blob:")) return;
      event.preventDefault();
      resolveBlob(link);
    };
    document.addEventListener("click", download, true);
    HTMLAnchorElement.prototype.click = function click() {
      if (this.hasAttribute("download") && this.href.startsWith("blob:")) resolveBlob(this);
      else originalClick.call(this);
    };
  }
  window.addEventListener("message", connect);
  window.__masiraAndroidCleanup = () => {
    window.removeEventListener("message", connect);
    if (download) document.removeEventListener("click", download, true);
    if (port) port.close();
    window.print = originalPrint;
    HTMLAnchorElement.prototype.click = originalClick;
  };
})
