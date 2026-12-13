const form = document.getElementById('form')
const input = document.getElementById('url')
const status = document.getElementById('status')

async function load() {
  const { vesperUrl } = await chrome.storage.sync.get({ vesperUrl: '' })
  if (input instanceof HTMLInputElement) input.value = typeof vesperUrl === 'string' ? vesperUrl : ''
}

form?.addEventListener('submit', async event => {
  event.preventDefault()
  if (!(input instanceof HTMLInputElement) || !status) return
  const raw = input.value.trim().replace(/\/+$/, '')
  if (raw && !/^https?:\/\/[^/\s]+/i.test(raw)) {
    status.textContent = 'Enter a valid http:// or https:// URL.'
    status.className = 'error'
    return
  }
  await chrome.storage.sync.set({ vesperUrl: raw })
  status.textContent = raw ? 'Saved.' : 'Reset to default.'
  status.className = ''
})

void load()
