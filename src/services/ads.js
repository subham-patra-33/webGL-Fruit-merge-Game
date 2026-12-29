const ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT || '').trim()
export const AD_SLOTS = {
  home: (import.meta.env.VITE_ADSENSE_SLOT_HOME || '').trim(),
  gameOver: (import.meta.env.VITE_ADSENSE_SLOT_GAMEOVER || '').trim(),
}

let scriptLoaded = false

export function isAdsConfigured() {
  return /^ca-pub-\d{10,}$/.test(ADSENSE_CLIENT)
}

export function initAdSense() {
  if (!isAdsConfigured() || scriptLoaded || typeof document === 'undefined') return
  scriptLoaded = true

  const script = document.createElement('script')
  script.async = true
  script.crossOrigin = 'anonymous'
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT)}`
  document.head.appendChild(script)
}

export function mountAdSlot(containerEl, slotId) {
  if (!containerEl) return
  if (!isAdsConfigured() || !slotId) {
    containerEl.classList.add('hidden')
    containerEl.innerHTML = ''
    return
  }

  initAdSense()
  containerEl.classList.remove('hidden')

  if (containerEl.dataset.mountedSlot === slotId) return
  containerEl.dataset.mountedSlot = slotId
  containerEl.innerHTML = `
    <span class="ad-label">Advertisement</span>
    <ins class="adsbygoogle"
      style="display:block"
      data-ad-client="${ADSENSE_CLIENT}"
      data-ad-slot="${slotId}"
      data-ad-format="auto"
      data-full-width-responsive="true"></ins>
  `

  try {
    ;(window.adsbygoogle = window.adsbygoogle || []).push({})
  } catch {
    // AdSense script not ready or blocked by browser extension; fail silently
  }
}
