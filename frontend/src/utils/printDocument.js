export function printDocument(element) {
  if (!element) return;
  const frame = document.createElement('iframe');
  frame.title = 'Print document';
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const target = frame.contentDocument;
  target.open();
  target.write('<!doctype html><html><head><title>Smart Sun Power</title><style>body{font-family:Arial,sans-serif;color:#16324a;padding:32px}h1{font-size:24px}p{line-height:1.7}section{margin:24px 0}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:10px;text-align:left}@page{margin:16mm}</style></head><body></body></html>');
  target.close();
  target.body.appendChild(element.cloneNode(true));
  frame.contentWindow.focus();
  frame.contentWindow.print();
  setTimeout(() => frame.remove(),60000);
}
