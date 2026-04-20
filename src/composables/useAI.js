import { ref } from 'vue'

// window.Summarizer and window.LanguageModel are the correct globals in Chrome 138+
// (NOT window.ai.summarizer / window.ai.languageModel — those are old/removed)
// Availability returns: 'available' | 'downloadable' | 'unavailable'

const isAIAvailable = ref(false)
const aiStatus = ref('checking') // 'checking' | 'ready' | 'downloading' | 'unavailable'
let _aiMode = null // 'Summarizer' | 'LanguageModel' | null

// Probe runs inside a real http/https tab via executeScript (window.ai is blocked
// in chrome-extension:// origins; Summarizer/LanguageModel ARE available in pages)
const PROBE_FN = async () => {
  // Try Summarizer API first (Chrome 138+)
  if (typeof Summarizer !== 'undefined') {
    try {
      const avail = await Summarizer.availability()
      if (avail === 'available' || avail === 'downloadable') {
        return { mode: 'Summarizer', available: avail }
      }
    } catch {}
  }

  // Fall back to LanguageModel / Prompt API (Chrome 127+)
  if (typeof LanguageModel !== 'undefined') {
    try {
      const avail = await LanguageModel.availability({
        expectedInputs: [{ type: 'text' }],
        expectedOutputs: [{ type: 'text' }],
      })
      if (avail !== 'unavailable') {
        return { mode: 'LanguageModel', available: avail }
      }
    } catch {}
  }

  return { mode: 'none', available: 'unavailable' }
}

async function detectAI() {
  try {
    const allTabs = await chrome.tabs.query({ currentWindow: true })
    // Only probe tabs that are fully loaded; skip tabs with unstable frames
    const webTabs = allTabs.filter(t => t.url?.startsWith('http') && t.status === 'complete')
    if (!webTabs.length) { aiStatus.value = 'unavailable'; return }

    for (const webTab of webTabs) {
      try {
        const [res] = await chrome.scripting.executeScript({
          target: { tabId: webTab.id },
          func: PROBE_FN,
        })
        const { mode, available } = res?.result ?? {}
        if (mode && mode !== 'none') {
          _aiMode = mode
          isAIAvailable.value = true
          aiStatus.value = available === 'downloadable' ? 'downloading' : 'ready'
        } else {
          aiStatus.value = 'unavailable'
        }
        return // got a definitive answer from this tab
      } catch {
        // This tab's frame was unstable — try the next one
      }
    }

    aiStatus.value = 'unavailable'
  } catch {
    aiStatus.value = 'unavailable'
  }
}

detectAI()

// ─── Per-tab summarisation ─────────────────────────────────────────────────

const SUMMARISE_FN = async (tabTitle, mode) => {
  const pageContent = (document.body?.innerText ?? '').slice(0, 3000)
  const input = pageContent || tabTitle

  try {
    if (mode === 'Summarizer' && typeof Summarizer !== 'undefined') {
      const avail = await Summarizer.availability()
      if (avail === 'unavailable') return { __error: 'Summarizer unavailable' }
      if (avail === 'downloading') return { __error: 'Summarizer model still downloading' }

      const summarizer = await Summarizer.create({
        type: 'teaser',
        format: 'plain-text',
        length: 'short',
        sharedContext: `Tab title: ${tabTitle}`,
      })
      const raw = await summarizer.summarize(input)
      summarizer.destroy?.()
      return { text: raw?.trim() || null }
    }

    if (mode === 'LanguageModel' && typeof LanguageModel !== 'undefined') {
      const session = await LanguageModel.create({
        systemPrompt:
          'You summarise web pages. Reply with ONE sentence of 50 words or fewer describing what the page is about. No punctuation at the end.',
        expectedInputs: [{ type: 'text' }],
        expectedOutputs: [{ type: 'text' }],
      })
      const raw = await session.prompt(
        `Page title: "${tabTitle}"\n\nContent:\n${input.slice(0, 1500)}`
      )
      session.destroy?.()
      return { text: raw?.trim() || null }
    }
  } catch (e) {
    return { __error: e?.message ?? String(e) }
  }

  return { __error: 'No AI mode matched' }
}

export function useAI() {
  async function summariseTab(tab) {
    if (!tab.url?.startsWith('http')) return null

    try {
      // If detection hasn't resolved yet, probe this specific tab inline
      let mode = _aiMode
      if (!mode) {
        const [probeRes] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: PROBE_FN,
        })
        const result = probeRes?.result ?? {}
        if (result.mode && result.mode !== 'none') {
          _aiMode = mode = result.mode
          isAIAvailable.value = true
          aiStatus.value = result.available === 'downloadable' ? 'downloading' : 'ready'
        }
      }

      if (!mode) return null

      const [res] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: SUMMARISE_FN,
        args: [tab.title || tab.url, mode],
      })

      const result = res?.result
      if (!result) return null

      if (result.__error) {
        console.warn('summariseTab error:', tab.title, result.__error)
        return null
      }

      if (!result.text) return null

      const summary = result.text.split(/\s+/).slice(0, 50).join(' ')
      return { summary, topic: assignTopic(tab.title, summary) }
    } catch (err) {
      console.warn('summariseTab:', tab.title, err?.message)
      return null
    }
  }

  function assignTopic(title, summary) {
    const text = `${title} ${summary}`.toLowerCase()
    const map = [
      { label: 'Development', kw: ['github', 'code', 'npm', 'api', 'docs', 'developer', 'stack overflow', 'programming', 'javascript', 'python', 'css', 'html', 'react', 'vue', 'git'] },
      { label: 'Work',        kw: ['jira', 'notion', 'confluence', 'slack', 'trello', 'asana', 'meeting', 'project', 'ticket', 'sprint', 'linear'] },
      { label: 'Learning',    kw: ['tutorial', 'course', 'learn', 'guide', 'how to', 'udemy', 'coursera', 'youtube', 'video', 'introduction'] },
      { label: 'News',        kw: ['news', 'article', 'breaking', 'report', 'bbc', 'cnn', 'reuters', 'guardian', 'techcrunch', 'verge'] },
      { label: 'Shopping',    kw: ['buy', 'cart', 'shop', 'store', 'amazon', 'ebay', 'price', 'product', 'checkout', 'order'] },
      { label: 'Social',      kw: ['twitter', 'x.com', 'linkedin', 'reddit', 'facebook', 'instagram', 'tiktok', 'social'] },
    ]
    for (const { label, kw } of map) {
      if (kw.some(k => text.includes(k))) return label
    }
    return 'Miscellaneous'
  }

  return { summariseTab, isAIAvailable, aiStatus }
}
