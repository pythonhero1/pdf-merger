const tool = "pdf-merger";
const get = id => document.getElementById(id);
const form = get('form');
const status = get('status');
const results = get('results');
const files = get('files');
const queue = get('queue');
let selected = [];
const urls = [];

function renderQueue() {
  queue.replaceChildren();
  selected.forEach((file, index) => {
    const row = document.createElement('li');
    row.className = 'file-row';
    const name = document.createElement('span');
    name.textContent = file.name;
    row.append(name);
    for (const [label, delta] of [['Up', -1], ['Down', 1], ['Remove', 0]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label', label + ' ' + file.name);
      button.disabled = delta !== 0 && !selected[index + delta];
      button.addEventListener('click', () => {
        if (delta === 0) selected.splice(index, 1);
        else [selected[index], selected[index + delta]] = [selected[index + delta], selected[index]];
        renderQueue();
      });
      row.append(button);
    }
    queue.append(row);
  });
}

files?.addEventListener('change', () => {
  if (files.files.length) {
    selected = files.multiple ? [...selected, ...files.files] : [...files.files];
    renderQueue();
    status.textContent = '';
  }
  files.value = '';
});

function addResult(blob, name, detail = '') {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  const card = document.createElement('article');
  card.className = 'result';
  if (blob.type.startsWith('image/')) {
    const image = document.createElement('img');
    image.src = url;
    image.alt = 'Preview of ' + name;
    card.append(image);
  }
  const link = document.createElement('a');
  link.className = 'download';
  link.href = url;
  link.download = name;
  link.textContent = 'Download ' + name;
  card.append(link);
  if (detail) {
    const caption = document.createElement('p');
    caption.textContent = detail;
    card.append(caption);
  }
  results.append(card);
}

async function makePdf(input) {
  const { PDFDocument } = await import('pdf-lib');
  const output = await PDFDocument.create();
  for (const file of input) {
    status.textContent = 'Processing ' + file.name + '…';
    try {
      const source = await PDFDocument.load(await file.arrayBuffer());
      const pages = await output.copyPages(source, source.getPageIndices());
      for (const page of pages) output.addPage(page);
    } catch {
      throw new Error('Could not read ' + file.name + '. Check that the file opens and is unlocked.');
    }
  }
  addResult(new Blob([await output.save()], { type: 'application/pdf' }), 'merged.pdf',
    output.getPageCount() + ' pages');
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const input = [...selected];
  if (tool !== 'qr-code-generator' && input.length < (tool === 'pdf-merger' ? 2 : 1)) {
    status.textContent = tool === 'pdf-merger' ? 'Add at least two PDFs.' : 'Choose an image first.';
    return;
  }
  const controls = [...form.querySelectorAll('button, input, select, textarea')].filter(element => !element.disabled);
  for (const control of controls) control.disabled = true;
  results.replaceChildren();
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
  status.textContent = 'Processing…';
  try {
    await makePdf(input);
    status.textContent = 'Ready to download.';
  } catch (error) {
    status.textContent = error.message || 'Processing failed. Try a smaller file.';
  } finally {
    for (const control of controls) control.disabled = false;
    if (queue) renderQueue();
  }
});
