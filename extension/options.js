const form = document.getElementById('form')
const urlInput = document.getElementById('url')
const autoOpenInput = document.getElementById('autoOpenOnStartup')
const pinTabInput = document.getElementById('pinVesperTab')
const status = document.getElementById('status')

async function load() {
  const { vesperUrl, autoOpenOnStartup, pinVesperTab } = await chrome.storage.sync.get({
    vesperUrl: '',
    autoOpenOnStartup: true,
    pinVesperTab: true,
  })
  if (urlInput instanceof HTMLInputElement) {
    urlInput.value = typeof vesperUrl === 'string' ? vesperUrl : ''
  }
  if (autoOpenInput instanceof HTMLInputElement) {
    autoOpenInput.checked = autoOpenOnStartup !== false
  }
  if (pinTabInput instanceof HTMLInputElement) {
    pinTabInput.checked = pinVesperTab !== false
  }
}

form?.addEventListener('submit', async event => {
  event.preventDefault()
  if (
    !(urlInput instanceof HTMLInputElement) ||
    !(autoOpenInput instanceof HTMLInputElement) ||
    !(pinTabInput instanceof HTMLInputElement) ||
    !status
  ) {
    return
  }

  const raw = urlInput.value.trim().replace(/\/+$/, '')
  if (raw) {
    let parsed = null
    try {
      parsed = new URL(raw)
    } catch {
      parsed = null
    }
    if (!parsed || !/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password) {
      status.textContent = 'Enter a valid http:// or https:// URL.'
      status.className = 'error'
      return
    }
  }

  await chrome.storage.sync.set({
    vesperUrl: raw,
    autoOpenOnStartup: autoOpenInput.checked,
    pinVesperTab: pinTabInput.checked,
  })
  status.textContent = 'Saved.'
  status.className = ''
})

void load()
