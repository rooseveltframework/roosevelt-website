// this will stop the JS from executing if CSS is disabled or a CSS file fails to load; it will also remove any existing CSS from the DOM
require('check-if-css-is-disabled')()
window.addEventListener('cssDisabled', (event) => {
  // undo any DOM manipulations and then stop any further JS from executing
  document.body.classList.replace('js', 'no-js')
  throw new Error('A CSS file failed to load at some point during the app\'s usage. It is unsafe to execute any further JavaScript if the CSS has not loaded properly.')
})

// replace no-js class with js class which allows us to write css that targets non-js or js enabled users separately
document.body.classList.replace('no-js', 'js')

// unhide nav button
//
// the nav button is hidden by default if js is disabled and revealed only if js is enabled
//
// if js is disabled and the user is on a small screen, the secondary nav in the footer is used exclusively
document.querySelectorAll('[commandfor]').forEach((el) => { el.removeAttribute('hidden') })

// on wide screens the nav sits in a column that the layout stretches to the height of the page, so on a long page its links scroll away while the column stays behind as empty space
//
// once the links have gone, the nav button is floated over that space, which is what the .nav-scrolled-away class styles; the css only acts on it above the mobile breakpoint, so this does nothing on a small screen where the button is on screen anyway
//
// the element measured is the one holding the links, not the column around it, because the column itself never leaves the viewport
const navLinks = document.querySelector('dialog#nav')
// the nav button and the search field both live above the fold, so both are floated over the column once the links have gone; the css only acts on this class above the mobile breakpoint, where they are on screen anyway
const floatOnceNavScrolls = [document.querySelector('button[commandfor="nav"]'), document.querySelector('search'), document.getElementById('floating-scroll-to-top')].filter(Boolean)

// the column is sized to its widest link rather than to a set width, so the css that right aligns the floating controls inside it is told how wide it actually is
const navColumn = document.getElementById('pages')
//
// a resize observer reports the width the browser already worked out, so nothing is measured on each resize event and only a change to the column itself is reported
if (navColumn && 'ResizeObserver' in window) {
  new window.ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty('--nav-column-width', `${entry.borderBoxSize[0].inlineSize}px`)
  }).observe(navColumn)
}
// an observer rather than a scroll handler, so nothing is measured while the page is merely being scrolled through
if (navLinks && floatOnceNavScrolls.length && 'IntersectionObserver' in window) {
  new window.IntersectionObserver(([entry]) => {
    // the links have to have left the top of the viewport, not merely be absent from it: on a viewport too short to show them all they are still partly on screen the whole way down, and being cut off is not the same as having scrolled past
    const scrolledAway = !entry.isIntersecting && entry.boundingClientRect.bottom < 0
    for (const element of floatOnceNavScrolls) element.classList.toggle('nav-scrolled-away', scrolledAway)
  }).observe(navLinks)
}

// the version picker in the masthead of the pages that aren't docs, which takes the place of the link to the newest docs that is there without js
//
// it lives here rather than with the docs pages' version picker in main.js because the homepage doesn't load main.js; every version it offers has docs of its own, so unlike that one it has no missing pages to fall back from
const mastheadVersionPicker = document.getElementById('masthead-version-picker')
if (mastheadVersionPicker) {
  mastheadVersionPicker.addEventListener('change', () => {
    const destination = mastheadVersionPicker.value
    if (destination.includes('github.com')) window.alert('Older versions of the documentation can be found by examining the GitHub repo history.')
    window.location = destination
  })
  mastheadVersionPicker.closest('label').removeAttribute('hidden')
  mastheadVersionPicker.closest('p').querySelector('a').setAttribute('hidden', 'true')
}

// activate semantic forms ui library js support https://github.com/rooseveltframework/semantic-forms
require('semantic-forms')()

// display search box that does an advanced github search that displays only when js is enabled; this can only work when js is enabled because of how github search works
//
// TODO: update above comment
document.querySelector('search').removeAttribute('hidden')
document.querySelector('search').insertAdjacentHTML('beforeend', '<output hidden><ul></ul></output>')

document.getElementById('search').addEventListener('focus', performSearch)
document.getElementById('search').addEventListener('input', performSearch)
document.getElementById('searchForm').addEventListener('submit', (event) => {
  event.preventDefault()
})
// the results are dismissed when the user is done with the search box: clicking or tapping somewhere else on the page, tabbing out of it, or pressing escape
//
// this is decided by where the click lands rather than by the field losing focus, because clicking a result takes focus off the field before the click on the link happens, and safari doesn't focus links that are clicked at all
const searchElement = document.querySelector('search')
const hideSearchResults = () => searchElement.querySelector('output').setAttribute('hidden', 'hidden')
document.addEventListener('pointerdown', (event) => {
  if (!searchElement.contains(event.target)) hideSearchResults()
})
searchElement.addEventListener('focusout', (event) => {
  // relatedTarget is where focus went, which is empty when it went nowhere in particular, e.g. to a link safari won't focus, so the results are only dismissed when focus has gone somewhere else that can be named
  if (event.relatedTarget && !searchElement.contains(event.relatedTarget)) hideSearchResults()
})
searchElement.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideSearchResults()
})
// the search index is fetched the first time the user shows interest in searching rather than on page load because most visitors never search and the index is much larger than the rest of the site's js combined
let searchIndex
function loadSearchIndex () {
  if (!searchIndex) {
    searchIndex = (async () => {
      const [currentPages, versionedPages] = await Promise.all([fetchSearchIndex('/js/search/latest.json'), fetchSearchIndex(versionedSearchIndexUrl())])

      // pages in an old version of the docs that are identical to their counterpart in the current docs are stored as pointers to that counterpart, so restore their text from it
      const currentPagesByFile = {}
      for (const page of currentPages) currentPagesByFile[page.file] = page
      const unchangedPages = new Set()
      for (const page of versionedPages) {
        if (!page.sameAs) continue
        page.text = currentPagesByFile[page.sameAs]?.text || ''
        unchangedPages.add(page.sameAs) // there's no reason to also list the current docs version of a page that hasn't changed since the version being viewed
      }

      // the version being viewed goes first so that its pages rank above the current docs in the results
      return [...versionedPages, ...currentPages.filter(page => !unchangedPages.has(page.file))]
    })()
  }
  return searchIndex
}

// if the current page is documentation for a specific version of a module, that version's slice of the search index is searched too; roosevelt's own docs are at /docs/[version] while the other modules' docs are at /docs/[repo-name]/[version]
function versionedSearchIndexUrl () {
  const match = window.location.pathname.match(/^\/docs\/(?:([^/]+)\/)?(\d+\.\d+\.\d+)(?:\/|$)/)
  if (!match) return null
  return `/js/search/${match[1] || 'roosevelt'}/${match[2]}.json`
}

// search is a progressive enhancement, so a slice of the index that can't be fetched is simply not searched rather than being treated as an error
async function fetchSearchIndex (url) {
  if (!url) return []
  try {
    const response = await window.fetch(url)
    if (!response.ok) return []
    return await response.json()
  } catch (error) {
    return []
  }
}

async function performSearch () {
  loadSearchIndex() // begin fetching the index as soon as the search box is focused so that it is ready by the time the user finishes typing
  const searchTerm = document.getElementById('search').value.toLowerCase().trim()
  document.querySelector('search output ul').innerHTML = ''
  if (searchTerm.replace(/\s/g, '').length) {
    const pages = await loadSearchIndex()

    // the user can keep typing while the index is being fetched, in which case a later call to this function renders the results for what they typed instead
    if (document.getElementById('search').value.toLowerCase().trim() !== searchTerm) return
    document.querySelector('search output ul').innerHTML = ''

    for (const file of pages) {
      if (file.text.toLowerCase().includes(searchTerm)) {
        // extract context around the search term
        //
        // the search term is escaped before it goes into the regex, so that what the user typed is matched literally rather than read as regex syntax, which would throw on an unbalanced bracket like `(`
        const regex = new RegExp(`(.{0,30})(${escapeRegExp(searchTerm)})(.{0,30})`, 'i') // match with up to n characters before and after
        const match = file.text.match(regex)
        let context = escapeHtml(searchTerm)
        if (match) {
          const before = match[1] || '' // up to n characters before the match
          const matchedText = match[2] // the matched search term
          const after = match[3] || '' // up to n characters after the match
          context = `${escapeHtml(before)}<strong>${escapeHtml(matchedText)}</strong>${escapeHtml(after)}` // highlight the matched term
        }

        // the index names the file each page was built into, e.g. docs/latest/get-started/index.html, and the page is linked to at its folder instead, which is its canonical url
        const url = `/${file.file.replace(/(^|\/)index\.html$/, '$1')}`
        document.querySelector('search output ul').insertAdjacentHTML('beforeend', `<li><a href="${escapeHtml(url)}" title="${escapeHtml(file.title)}">…${context}…</a></li>`)
      }
    }
    const githubSearchUrl = `https://github.com/search?q=${encodeURIComponent(`org:rooseveltframework language:Markdown ${document.getElementById('search').value}`)}&type=code`
    document.querySelector('search output ul').insertAdjacentHTML('beforeend', `<li><a href="${escapeHtml(githubSearchUrl)}">Search this term on GitHub</a></li>`)
    // TODO: show/hide based on both focus and non-whitespace search term presence
    document.querySelector('search output').removeAttribute('hidden')
  } else {
    document.querySelector('search output').setAttribute('hidden', 'hidden')
  }
}

// the page text, titles, and what the user typed are all plain text, so they are escaped before they are put into the search results as html
function escapeHtml (text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}
function escapeRegExp (text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// add permalink icons to <h[n]> tags
document.querySelectorAll('div.content > article h1[id], div.content > article h2[id], div.content > article h3[id], div.content > article h4[id], div.content > article h5[id], div.content > article h6[id]').forEach((el) => {
  el.insertAdjacentHTML('beforeend', ` <small class="permalink"><a href="#${el.id}" class="no-underline" title="Permalink">🔗</a></small>`)
  el.addEventListener('mouseover', () => {
    el.querySelector('small').style.opacity = 1
  })
  el.addEventListener('mouseout', () => {
    el.querySelector('small').style.opacity = 0
  })
})

// headings used to be given ids with their hyphens squashed out, e.g. #usehttps rather than #use-https, so a link someone saved or shared back then names an id that is no longer on the page
//
// such a link is sent on to the heading whose id reads the same once its hyphens are dropped, rather than leaving the reader at the top of the page
if (window.location.hash && !document.getElementById(decodeURIComponent(window.location.hash.slice(1)))) {
  const squashed = decodeURIComponent(window.location.hash.slice(1))
  const heading = [...document.querySelectorAll('article h1[id], article h2[id], article h3[id], article h4[id], article h5[id], article h6[id]')].find(el => el.id.replaceAll('-', '') === squashed)
  if (heading) {
    window.history.replaceState(null, '', `#${heading.id}`)
    heading.scrollIntoView()
  }
}

// add light/dark mode picker
//
// "OS preference" is a choice of its own rather than the absence of one, so that someone who picked light or dark can go back to following their os
const savedTheme = getCookie('theme')
document.querySelector('dialog#nav')?.insertAdjacentHTML('beforeend', `<details id="theme">
  <summary>Theme</summary>
  <form class="semanticForms">
    <select id="mode-selector">
      <option value="os">OS preference</option>
      <option value="light"${savedTheme === 'light' ? ' selected' : ''}>Light</option>
      <option value="dark"${savedTheme === 'dark' ? ' selected' : ''}>Dark</option>
    </select>
  </form>
</details>`)

// other tabs open on the site are told when the theme is changed in this one, so that they all switch together rather than each keeping the theme it was loaded with
//
// the choice is kept in a cookie rather than in localStorage, which doesn't fire the storage event other tabs could listen for, so they are told over a broadcast channel instead
const themeChannel = 'BroadcastChannel' in window ? new window.BroadcastChannel('theme') : null
themeChannel?.addEventListener('message', (event) => {
  const modeSelector = document.getElementById('mode-selector')
  if (modeSelector) modeSelector.value = event.data
  setTheme()
})
document.getElementById('mode-selector')?.addEventListener('change', (event) => {
  setCookie('theme', event.target.value, 4015) // save the preference for 11 years
  setTheme()
  themeChannel?.postMessage(event.target.value)
})

// the style the teddy live demo's output is given, so it's set in the site's type, in the ink and on the brighter paper of the form fields of the theme being shown; it's read from the palette, so it follows any change to it
//
// the output is in a sandboxed iframe, which the page's stylesheets don't reach, so the style goes in the document the iframe is given; the spaces inside the braces keep teddy from reading them as variables
window.liveDemoStyle = () => {
  const palette = window.getComputedStyle(document.documentElement)
  return `<style>body { margin: 0; padding: 15px; font-family: "Source Serif 4", Georgia, serif; color: ${palette.getPropertyValue('--ink').trim()}; background-color: ${palette.getPropertyValue('--paper-bright').trim()}; }</style>`
}

function setTheme () {
  const choice = getCookie('theme')
  const osPreference = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  window.theme = choice === 'light' || choice === 'dark' ? choice : osPreference
  if (window.theme === 'dark') {
    document.querySelector('html').classList.remove('light')
    document.querySelector('html').classList.add('dark')
    document.querySelector('link[href="/css/highlight.js.dark.css"]')?.remove()
    document.querySelector('link[href="/css/highlight.js.light.css"]')?.remove()
    document.querySelector('head').insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/css/highlight.js.dark.css">')
  } else {
    document.querySelector('html').classList.remove('dark')
    document.querySelector('html').classList.add('light')
    document.querySelector('link[href="/css/highlight.js.dark.css"]')?.remove()
    document.querySelector('link[href="/css/highlight.js.light.css"]')?.remove()
    document.querySelector('head').insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/css/highlight.js.light.css">')
  }
  document.querySelectorAll('form.semanticForms').forEach((form) => {
    form.classList.remove('light')
    form.classList.remove('dark')
    form.classList.add(window.theme)
  })
  // <source> elements that pick an image by os theme are flipped when the chosen theme doesn't match the os
  //
  // each one's original media query is kept so that this works out the same answer however many times it's run, since the theme can now be changed from another tab as well as by the os
  document.querySelectorAll('source[media^="(prefers-color-scheme"]').forEach((el) => {
    el.dataset.osMedia ??= el.getAttribute('media')
    const flipped = el.dataset.osMedia.includes('dark') ? '(prefers-color-scheme: light)' : '(prefers-color-scheme: dark)'
    el.setAttribute('media', osPreference === window.theme ? el.dataset.osMedia : flipped)
  })
  // the teddy live demo's output is in a sandboxed iframe this page can't reach into, so its colors are changed by rewriting the style at the head of the document it was given
  document.querySelectorAll('.teddy-live-demo iframe').forEach((iframe) => {
    const restyled = iframe.srcdoc.replace(/^<style>[^<]*<\/style>/, window.liveDemoStyle())
    if (restyled !== iframe.srcdoc) iframe.srcdoc = restyled
  })
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { setTheme() })
setTheme()

// cookie management utility functions
function getCookie (name) {
  const cookies = document.cookie.split('; ')
  for (const cookie of cookies) {
    const [key, value] = cookie.split('=')
    if (key === name) return value
  }
  return null
}
function setCookie (name, value, days) {
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString()
  document.cookie = `${name}=${value}; expires=${expires}; path=/`
}

// show title attributes as styled tooltips rather than the browser's own, in browsers that support them; this is semantic forms's tooltip, which reads each element's title as it's hovered or focused, so titles added later, such as on the search results, get one too https://github.com/rooseveltframework/semantic-forms
require('semantic-forms/tooltips')()
