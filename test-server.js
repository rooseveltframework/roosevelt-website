// this file builds the roosevelt website, serves it, and rebuilds it as you edit
//
// run it to do that:
//   node test-server.js                 build the site, serve it, and rebuild the pages you edit as you edit them
//   node test-server.js --production-mode   build and serve without watching
//   node test-server.js --build         write the site out and stop there, which is what `npm run build` does
//   node test-server.js --fast-mode     build only the current version of each module's docs, which is most of the build
//
// require it to get at the pieces the test suite checks; requiring it builds nothing, since the build only runs when this file is the one node was pointed at
require('@colors/colors')
const fs = require('fs')
const path = require('path')

// the --fast-mode cli flag builds only the current version of each module's docs, skipping the old versions, which are the large majority of the pages on the site
//
// it's meant for development; the old versions of the docs that are already in the docs folder are left alone rather than rebuilt or deleted, so the site remains browsable
const fastMode = process.argv.includes('--fast-mode')

// matches the folders that hold an old version of a module's docs; roosevelt's own docs are in docs/[version] while the other modules' docs are in docs/[repo-name]/[version]
const oldVersionPages = ['docs/[0-9]*.[0-9]*.[0-9]*/**', 'docs/*/[0-9]*.[0-9]*.[0-9]*/**']

// markdown files to convert to html
const repos = {
  'check-if-css-is-disabled': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html'
  },
  'crossplatform-killport': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html'
  },
  'express-browser-reload': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'express-html-validator': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'fallback-dependencies': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'minify-html-attributes': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'multi-db-driver': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'node-php-runner': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'progressively-enhance-web-components': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  roosevelt: {
    'CHANGELOG.md': 'changelog.html',
    'GET-STARTED.md': 'get-started.html',
    'CODING-APPS.md': 'coding-apps.html',
    'CONFIGURATION.md': 'configuration.html',
    'DEPLOYMENT.md': 'deployment.html'
    // roosevelt's configuration params are split across a set of CONFIG-*.md files; those are added below rather than listed here
  },
  'roosevelt-logger': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'semantic-forms': {
    'CHANGELOG.md': 'changelog.html'
  },
  'single-page-express': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  'source-configs': {
    'README.md': 'index.html',
    'CHANGELOG.md': 'changelog.html',
    'USAGE.md': 'usage.html',
    'CONFIGURATION.md': 'configuration.html'
  },
  teddy: {
    'CHANGELOG.md': 'changelog.html',
    'benchmarker/BENCHMARKS.md': 'benchmarks.html' // it sits beside the benchmarker that produces it rather than at the root of the repo
  }
}

// a couple of these projects document one topic across a set of subpages, and each one publishes the list of them somewhere this site can read: roosevelt in the details element in CONFIGURATION.md, semantic forms in the navigation of its own docs site
//
// reading those lists rather than repeating them here means adding, renaming, or reordering one of those pages needs no change to this site
//
// a few of the labels in those lists are too long to sit comfortably in the navigation
//
// only the navigation uses these: the page's own title and the table of contents keep the fuller wording, which is more descriptive in search results and matches how the docs read on github
const shortNavLabels = {
  'Isomorphic (single page app)': 'SPA support',
  'Events and Express variables': 'Events & Express vars',
  'Environment variables and command line usage': 'Env vars & CLI usage',
  'Checkboxes, radios and switches': 'Checkboxes & friends'
}

function harvestConfigSubpages () {
  let index
  try {
    index = fs.readFileSync(path.join('node_modules', 'docs-roosevelt', 'CONFIGURATION.md'), 'utf8')
  } catch {
    return [] // no configuration docs to read, so there are no subpages to build
  }
  return configSubpagesFrom(index)
}

// reads the list of subpages out of the configuration index, which an old version of the docs needs done to the index as it stood in that version rather than to the current one
function configSubpagesFrom (index) {
  const details = index.match(/<details[^>]*>[\s\S]*?<\/details>/i)
  if (!details) return []

  return [...details[0].matchAll(/<a href="\.\/([^"]+\.md)"[^>]*>([^<]+)<\/a>/g)].map(match => ({
    file: match[1],
    label: match[2],
    navLabel: shortNavLabels[match[2]] || match[2],
    // the file name decides the url, so CONFIG-FILE-PATHS.md is served at config-file-paths
    page: match[1].toLowerCase().replace(/\.md$/, '')
  }))
}

const configSubpages = harvestConfigSubpages()
for (const subpage of configSubpages) repos.roosevelt[subpage.file] = `${subpage.page}.html`

// semantic forms 5.3.6 split the bulk of its usage page out into a page per topic, which its own docs site lists in the navigation it nests under that page's link
//
// that nested list is where the pages are read from; this site's navigation lays them out flat, as siblings of the usage page they came out of, since they read as topics of their own rather than as parts of it
//
// those pages arrive as teddy templates rather than markdown, so unlike roosevelt's configuration subpages they are already being copied in; only the list of them is needed here
function harvestSemanticFormsSubpages () {
  let layout
  try {
    layout = fs.readFileSync(path.join('node_modules', 'docs-semantic-forms', 'docs', 'statics', 'pages', 'layouts', 'main.html'), 'utf8')
  } catch {
    return [] // no layout to read, so there is no list of subpages to build
  }

  // the subpages are the list nested inside the usage page's own entry, which is what tells them apart from the rest of that navigation
  const nested = layout.match(/<a href="\/usage\.html"[^>]*>[\s\S]*?<\/a>\s*<ul>([\s\S]*?)<\/ul>/i)
  if (!nested) return [] // this version of semantic forms had not split its usage page up yet

  return [...nested[1].matchAll(/<a href="\/([^"]+)\.html"[^>]*>([^<]+)<\/a>/g)].map(match => ({
    label: match[2],
    navLabel: shortNavLabels[match[2]] || match[2],
    // the file name decides the url, the same way it does for the rest of the templates copied out of that repo
    page: match[1]
  }))
}

const semanticFormsSubpages = harvestSemanticFormsSubpages()

// a release that shipped without the markdown this site builds its pages from has no docs to offer, so it is left out of the version history rather than published as a version whose pages are missing or, worse, left holding the previous release's text
//
// minify-html-attributes 1.1.0 added a files allowlist to its package.json without listing its markdown, so npm packed the module without CHANGELOG.md, USAGE.md, or CONFIGURATION.md; 1.1.1 puts them back, and this entry can go once it is out
//
// the skip covers both writing the version's folder and listing it, so a copy left on disk from an earlier build is not offered either
const skippedVersions = {
  'minify-html-attributes': ['1.1.0']
}

function versionIsSkipped (repo, version) {
  return (skippedVersions[repo] || []).includes(version)
}

// old versions of the docs that the build keeps exactly as they are committed rather than rebuilding them from their markdown
//
// each old version is rebuilt from the last commit before the next tagged release, which goes wrong when the docs were reorganized for the next release before it was tagged, since the commit before the tag already has the new layout
//
// roosevelt 0.31.8: its configuration docs were split into a page per topic for 0.32.0 before that was tagged, so rebuilt from the commit before 0.32.0 its configuration page would link to subpages 0.31.8 does not have, and its other pages would describe 0.32.0
const frozenVersions = {
  roosevelt: ['0.31.8']
}

// compares two version numbers the way semver does, e.g. 1.2.10 is newer than 1.2.9 rather than older than it like a default alphabetical sort would conclude
function compareVersions (a, b) {
  // split the version number away from its prerelease tag, e.g. the "-beta.1" in "1.0.0-beta.1"
  const [aVersion, ...aPrerelease] = a.split('-')
  const [bVersion, ...bPrerelease] = b.split('-')

  // compare the major, then minor, then patch numbers numerically
  const aNumbers = aVersion.split('.').map(number => parseInt(number, 10) || 0)
  const bNumbers = bVersion.split('.').map(number => parseInt(number, 10) || 0)
  for (let i = 0; i < Math.max(aNumbers.length, bNumbers.length); i++) {
    const difference = (aNumbers[i] || 0) - (bNumbers[i] || 0)
    if (difference) return difference
  }

  // the numbers are identical, so a prerelease of a version is older than the release of that same version
  if (aPrerelease.length && !bPrerelease.length) return -1
  if (!aPrerelease.length && bPrerelease.length) return 1
  return aPrerelease.join('-').localeCompare(bPrerelease.join('-'), undefined, { numeric: true })
}

// this function executes before the roosevelt static site generator does its things
//
// its main purpose is to create teddy templates from markdown files and import templates from other repos to assemble the full list of pages to run through the static site generator
function onBeforeStatics (app) {
  app.get('teddy').clearTemplates()

  // count how many versions of the documentation there are for each module
  const versions = {}
  const numbers = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
  for (const repo in repos) {
    // get the preexisting docs
    let files
    if (repo === 'roosevelt') files = fs.readdirSync('statics/pages/docs') // roosevelt's docs are in the docs folder
    else files = fs.readdirSync(`statics/pages/docs/${repo}`) // the other modules' docs are in docs/[repo-name]

    // see if the file is a folder named for a version number
    for (const file of files) {
      if (!numbers.includes(file.charAt(0))) continue // it's not a version folder
      if (versionIsSkipped(repo, file)) continue // this release has no docs to show, so it is kept out of the version history
      if (!versions[repo]) versions[repo] = []
      versions[repo].push(file) // add this version to the list
    }
    versions[repo].sort(compareVersions).reverse() // sort the list so that the most recent version is at the start of the array
    versions[repo][0] = versions[repo][0] + ' (latest)' // append ' (latest)' to the most recent version
    versions[repo].push('Older...') // this will redirect to github commit history
  }

  // make an object with the same keys as `versions` and values set to 'latest' by default; will be overridden below for files derived from old versions of the docs
  const currentVersion = Object.keys(versions).reduce((acc, key) => {
    acc[key] = 'latest'
    return acc
  }, {})

  // create models for specific pages based on which repo it is derived from so we can include that repo's version history in the model
  const fileList = fs.readdirSync('statics/pages/docs', { recursive: true })
  for (const file of fileList) {
    if (!fs.lstatSync(path.join('statics/pages/docs', file)).isDirectory()) {
      const parts = file.split('/')
      let thisRepo
      if (versions[parts[0]]) thisRepo = parts[0]
      else thisRepo = 'roosevelt'
      const thisReposVersions = versions[thisRepo]

      // make links to each version of the docs
      const versionLinks = {}
      for (const version of thisReposVersions) {
        const isLatest = version.includes('latest')
        const versionWithoutLatest = version.split(' ')[0]
        const fileParts = file.split('/')
        const lastPart = fileParts.pop()
        fileParts.pop()
        let newUrl = ('/docs/' + fileParts.join('/') + '/' + (isLatest ? 'latest' : versionWithoutLatest) + '/' + lastPart).replace('//', '/')
        newUrl = newUrl.slice(0, -5)
        if (newUrl.endsWith('/index')) newUrl = newUrl.slice(0, -6)

        // the configuration subpages only exist from 0.32.0 onward, so picking an older version from one of them lands on the single configuration page those docs had rather than on a page that was never built
        if (thisRepo === 'roosevelt' && lastPart.startsWith('config-') && compareVersions(versionWithoutLatest, '0.32.0') < 0) newUrl = newUrl.replace(/\/config-[^/]*$/, '/configuration')

        // a module gains and loses doc pages between releases, so the page this link corresponds to may not exist in the version being linked to; that version's index is somewhere real, which a 404 is not
        //
        // this is the general form of the configuration special case above, which stays because it lands somewhere better than the index for the pages it covers
        if (version !== 'Older...') {
          const source = path.normalize(`statics/pages${newUrl}`)
          if (!fs.existsSync(`${source}.html`) && !fs.existsSync(path.join(source, 'index.html'))) {
            newUrl = ('/docs/' + fileParts.join('/') + '/' + (isLatest ? 'latest' : versionWithoutLatest)).replace('//', '/')
          }
        }

        if (version === 'Older...') newUrl = `https://github.com/rooseveltframework/${thisRepo}/commits/main/README.md`
        else newUrl += '/' // each page is built into a folder of its own, and github pages redirects to the url with the slash on it
        versionLinks[version] = newUrl
      }

      // set the currentVersion object for the template
      const localCurrentVersion = { ...currentVersion }
      localCurrentVersion[thisRepo] = file.split('/')
      localCurrentVersion[thisRepo] = localCurrentVersion[thisRepo][localCurrentVersion[thisRepo].length - 2]
      if (versions[thisRepo][0].replace(' (latest)', '') === localCurrentVersion[thisRepo]) localCurrentVersion[thisRepo] = 'latest'

      // set currentPage
      let currentPage = `/docs/${file.slice(0, -5)}`
      if (currentPage.endsWith('/index')) currentPage = currentPage.slice(0, -6)

      // the roosevelt version whose docs this page's navigation links to, which is the page's own version on a roosevelt page and the newest one everywhere else
      //
      // the redirect pages that sit above the version folders have no version of their own, so they are treated as the newest one too
      const newestRoosevelt = versions.roosevelt[0].replace(' (latest)', '')
      const rooseveltVersion = !localCurrentVersion.roosevelt || localCurrentVersion.roosevelt === 'latest' ? newestRoosevelt : localCurrentVersion.roosevelt

      // the same for semantic forms, whose usage docs this page's navigation links to
      const newestSemanticForms = versions['semantic-forms'][0].replace(' (latest)', '')
      const semanticFormsVersion = !localCurrentVersion['semantic-forms'] || localCurrentVersion['semantic-forms'] === 'latest' ? newestSemanticForms : localCurrentVersion['semantic-forms']

      // the subpages the newest docs list, narrowed to the ones the version this page's navigation links to actually has, since a subpage added in a later version, such as semantic forms' tooltips page, would otherwise be offered by every older version and lead nowhere
      const rooseveltFolder = localCurrentVersion.roosevelt || 'latest'
      const semanticFormsFolder = localCurrentVersion['semantic-forms'] || 'latest'
      const thisVersionsConfigSubpages = configSubpages.filter(subpage => fs.existsSync(path.join('statics/pages/docs', rooseveltFolder, `${subpage.page}.html`)))
      const thisVersionsSemanticFormsSubpages = semanticFormsSubpages.filter(subpage => fs.existsSync(path.join('statics/pages/docs/semantic-forms', semanticFormsFolder, `${subpage.page}.html`)))

      // the address search engines are told to list this page at, which is its own, except on the newest version of a module's docs: that version is built twice, once under its number and once under latest, and the copy under latest is the one the sitemap lists
      const canonicalParts = file.split('/')
      if (canonicalParts.length >= 2 && localCurrentVersion[thisRepo] === 'latest') canonicalParts[canonicalParts.length - 2] = 'latest'

      // set the model for this file
      const model = {
        currentPage,
        canonical: app.get('sitemap').canonical(undefined, urlOf(`docs/${canonicalParts.join('/')}`)),
        currentRepo: thisRepo,
        currentVersion: localCurrentVersion,
        versions: versionLinks,

        // roosevelt 0.32.0 split its configuration docs into an index plus a page per group of params
        //
        // pages that link to an older version have to keep the navigation those docs had, which was a single configuration link, or they would offer subpages that do not exist for that version
        splitConfigDocs: compareVersions(rooseveltVersion, '0.32.0') >= 0,

        // the navigation builds its configuration subpage links from this, so it stays in step with whatever the index page lists
        configSubpages: thisVersionsConfigSubpages,

        // the configuration section of the navigation stays open while the visitor is somewhere inside it, the same way each module's section opens on its own pages
        //
        // it is limited to roosevelt's own pages because several other modules have a configuration page of their own, and being on one of those is no reason to open this section
        currentPageIsConfig: thisRepo === 'roosevelt' && /^(configuration|config-)/.test(path.basename(file, '.html')),

        // semantic forms 5.3.6 split the bulk of its usage page out into a page per topic, which the navigation lists alongside it
        //
        // a page linking to an older version keeps the lone usage link those docs had, the same way the configuration links above keep theirs
        splitSemanticFormsDocs: semanticFormsSubpages.length > 0 && compareVersions(semanticFormsVersion, '5.3.6') >= 0,

        // the navigation builds its semantic forms subpage links from this, so it stays in step with whatever that project's own navigation lists
        semanticFormsSubpages: thisVersionsSemanticFormsSubpages,

        // the demo page arrived in 5.1.1, so the older docs have no demo to offer
        //
        // which versions happen to carry one is not a documented change the way the usage split is, so this asks the built pages rather than naming a version to compare against
        hasSemanticFormsFullDemo: fs.existsSync(path.join('statics/pages/docs/semantic-forms', localCurrentVersion['semantic-forms'], 'fullDemo.html')),

        // the older versions of teddy shipped no benchmark results, so their docs have no benchmarks page to link to
        //
        // this asks the built pages for the same reason the demo page check above does
        hasTeddyBenchmarks: fs.existsSync(path.join('statics/pages/docs/teddy', localCurrentVersion.teddy, 'benchmarks.html'))
      }

      /*
        if the number of doc files changed between versions (e.g. we added a new page like USAGE.md that wasn't there before or removed an old page), then extra work will need to be done here to account for that so that switching to older versions of the documentation doesn't create bugs related to missing pages or missing links

        to account for that, when the time comes that we are in a situation like that, do if statement callouts here if a version is above or below a certain number then set a boolean to display a certain link to be true or false

        e.g.

        if ([version below a certain version]) {
          model.displayRepoNameLink = [true/false]
        }

        then in nav.html, add a check for that boolean to display certain links
      */

      // instruct roosevelt to use this model for that page
      app.get('htmlModels')[`docs/${file}`] = model
    }
  }

  // the * model will apply to all pages and will be overridden by a more specific model if one exists for that page when the static site is built
  //
  // the pages outside the docs tree, such as the splash page and the contributors list, link to the newest docs, so their navigation is built the way those docs' own pages build theirs
  app.get('htmlModels')['*'] = {
    currentVersion,

    // a link to the docs of each version of roosevelt, for the version picker in the homepage's masthead
    //
    // it's the same list of versions the docs pages' own version pickers offer, ending in the link to the older versions on github
    rooseveltLatest: versions.roosevelt[0].replace(' (latest)', ''),
    rooseveltVersions: Object.fromEntries(versions.roosevelt.map(version => [version, version === 'Older...' ? 'https://github.com/rooseveltframework/roosevelt/commits/main/README.md' : `/docs/${version.includes('latest') ? 'latest' : version}/`])),
    splitConfigDocs: compareVersions(versions.roosevelt[0].replace(' (latest)', ''), '0.32.0') >= 0,
    configSubpages,
    splitSemanticFormsDocs: semanticFormsSubpages.length > 0 && compareVersions(versions['semantic-forms'][0].replace(' (latest)', ''), '5.3.6') >= 0,
    semanticFormsSubpages,
    hasSemanticFormsFullDemo: fs.existsSync(path.join('statics/pages/docs/semantic-forms', 'latest', 'fullDemo.html')),
    hasTeddyBenchmarks: fs.existsSync(path.join('statics/pages/docs/teddy', 'latest', 'benchmarks.html'))
  }

  // the pages outside the docs tree have only the one copy each, so each is its own canonical page
  for (const file of fs.readdirSync('statics/pages')) {
    if (file.endsWith('.html')) app.get('htmlModels')[file] = { canonical: app.get('sitemap').canonical(undefined, urlOf(file)) }
  }
}

// the url a page is served at, from the path of its template in statics/pages or of the file built from it in docs, e.g. docs/latest/get-started.html and docs/latest/get-started/index.html are both /docs/latest/get-started/
//
// each page is built into a folder of its own, so the url ends in a slash; github pages redirects the url without one to it
function urlOf (file) {
  const url = file.replace(/\.html$/, '').replace(/(^|\/)index$/, '$1')
  return `/${url}${url && !url.endsWith('/') ? '/' : ''}`
}

// build pages from the other modules first
async function prebuild () {
  require('@colors/colors')
  const fs = require('fs')
  const path = require('path')
  const Logger = require('roosevelt-logger')
  const logger = new Logger()

  // markdown to html converter
  const showdown = require('showdown')
  const showdownConverter = new showdown.Converter({
    omitExtraWLInCodeBlocks: true, // remove extra newline at the end of a code block
    simplifiedAutoLink: true, // parse links even if they're not enclosed in markdown syntax
    excludeTrailingPunctuationFromURLs: true, // another natural language link parsing option, e.g. www.example.com! doesn't add the excalamation point to the link
    strikethrough: true, // supports markdown strikethroughs
    tables: true, // add support for tables
    literalMidWordUnderscores: true, // leave underscores inside words alone the way github does, so a name like FALLBACK_DEPENDENCIES_PREFERRED_WILDCARD is not partly italicized
    ghCompatibleHeaderId: true // give headings the ids github gives them, which is what the markdown's own anchor links were written against; showdown's default drops the hyphens, so "use https" becomes #usehttps and every #use-https link in the markdown points at nothing
  })

  // fix bug in showdown related to disableForced4SpacesIndentedSublists not working correctly; this forces all lists to be 4 spaces per indentation level before running it through the markdown to html converter
  //
  // the nesting level is counted from where the list starts rather than from the left margin, because a list may start indented by a space or two, which github still renders as a list; counted from the margin, a list starting at 2 spaces would be pushed out to 4, which showdown renders as a code block instead
  //
  // whatever else sits inside a list item, such as a code block, is moved along with the item's bullet, since content left at its old indentation no longer lines up with the item and showdown stops treating it as part of the list
  //
  // lines inside code blocks are otherwise left alone, since a line starting with a dash there is code, not a list item
  function normalizeMarkdownIndentation (inputMarkdown) {
    const lines = inputMarkdown.split('\n')
    let fence = null // the fence that opened the code block the current line is in, if it is in one
    let fenceShift = 0 // how far the lines of that code block are moved, which is however far the list item it belongs to was moved
    let listIndent = null // how far the first item of the current list is indented, if the current line is in a list
    let items = [] // the list items the current line may belong to, innermost last; each notes the column its content starts at in the markdown (from) and once normalized (to)
    let previousLine = ''
    const shift = (line, by) => by >= 0 ? ' '.repeat(by) + line : line.replace(new RegExp(`^ {0,${-by}}`), '')
    const normalizedLines = lines.map(line => {
      const normalizedLine = normalizeLine(line)
      previousLine = line
      return normalizedLine
    })
    return normalizedLines.join('\n')

    function normalizeLine (line) {
      const fenceMatch = line.match(/^(\s*)(`{3,}|~{3,})/)
      if (fence) {
        if (fenceMatch && fenceMatch[2][0] === fence[0] && fenceMatch[2].length >= fence.length) fence = null // the code block ends
        return line.trim() ? shift(line, fenceShift) : line
      }
      if (!line.trim()) return line // a blank line does not end a list
      const spaces = line.match(/^\s*/)[0].length
      const bullet = !/^\s*([-*_])(\s*\1){2,}\s*$/.test(line) && line.match(/^(\s*)([-*+]\s+)/) // a line of three or more dashes, asterisks, or underscores is a horizontal rule rather than a bullet
      const isListItem = bullet || /^\s*\d+[.)]\s/.test(line)
      if (!isListItem) {
        if (!spaces) { // text at the margin ends the list
          listIndent = null
          items = []
        }
        while (items.length && items[items.length - 1].from > spaces) items.pop() // it belongs to the innermost item it is indented far enough to be inside of
        const item = items[items.length - 1]
        const by = item ? item.to - item.from : 0
        if (fenceMatch) {
          fence = fenceMatch[2]
          fenceShift = by
          if (item && previousLine.trim()) return '\n' + shift(line, by) // showdown only sees a code block in a list item when a blank line comes before it
        }
        return shift(line, by)
      }
      if (listIndent === null) {
        if (spaces > 3) return line // indented this far with no list to belong to, it is a code block
        listIndent = spaces // the start of a new list
      }
      if (spaces < listIndent) listIndent = spaces
      while (items.length && items[items.length - 1].from > spaces) items.pop() // close the items this one is not nested inside of
      if (!bullet) return line // numbered lists are left as they are
      const level = Math.floor((spaces - listIndent) / 2) // calculate nesting level based on 2-space increments from the start of the list
      const normalizedIndentation = '    '.repeat(level) // normalize to 4 spaces per level
      items.push({ from: spaces + bullet[2].length, to: normalizedIndentation.length + 4 })
      return normalizedIndentation + bullet[2].trim() + '   ' + line.slice(spaces + bullet[2].length)
    }
  }

  // the templates some repos ship are copied in as they are, and they title their pages in lower case
  //
  // rather than copying them byte for byte, the page title is capitalized on the way through so that every page on the site is titled the same way
  function copyTemplate (from, to, repo, siblingPages = []) {
    let template = fs.readFileSync(from, 'utf8').replace(/(<arg pageTitle>)(.*?)(<\/arg>)/, (match, open, title, close) => {
      const parts = title.split(' — ')
      parts[parts.length - 1] = parts[parts.length - 1].charAt(0).toUpperCase() + parts[parts.length - 1].slice(1)
      return open + parts.join(' — ') + close
    })
    template = rewriteTemplateLinks(template, repo, siblingPages)
    fs.writeFileSync(to, template)
  }

  // a repo that keeps its docs as teddy templates also publishes them as its own site, where the pages sit at the root and link to each other as /page.html, which points at nothing here
  //
  // each one is redirected to the copy of that page this site builds, with the version left as a teddy variable so the same html serves both the latest and the numbered copy of a page
  //
  // only a link naming a page that was actually copied is rewritten, which leaves the rest of the markup alone, including the placeholder links the demo forms are built from
  function rewriteTemplateLinks (html, repo, siblingPages) {
    html = html.replace(/href="\/([A-Za-z0-9-]+\.html)(#[^"]*)?"/g, (match, file, anchor) => {
      if (!siblingPages.includes(file)) return match
      const page = file === 'index.html' ? '' : `${file.replace(/\.html$/, '')}/`
      return `href="/docs/${repo}/{currentVersion.${repo}}/${page}${anchor || ''}"`
    })

    // a few of those pages reach a sibling by spelling out this site's address instead, which works but names the version as it does so, so an older copy of the page sends the reader to the newest one rather than to the version they were reading
    //
    // the version becomes the same teddy variable as above, which also keeps the link inside whatever host the site is being served from rather than jumping to production
    return html.replace(/href="https:\/\/rooseveltframework\.org\/docs\/[^/"]+\/[^/"]+\/([A-Za-z0-9-]+)\/?(#[^"]*)?"/g, (match, page, anchor) => {
      if (!siblingPages.includes(`${page}.html`)) return match
      return `href="/docs/${repo}/{currentVersion.${repo}}/${page}/${anchor || ''}"`
    })
  }

  function markdownToHTML (text) {
    return showdownConverter.makeHtml(normalizeMarkdownIndentation(text))
  }

  // markdown files link to each other by file name, which works when reading them on github and points at nothing here
  //
  // each one is redirected to the page this site builds from it, with the version left as a teddy variable so the same html serves both the latest and the numbered copy of a page
  //
  // a link to a file this site does not build is left alone, since a broken link that still says where it meant to go is better than one pointing at a page that was never made
  function rewriteDocLinks (html, repo) {
    return html.replace(/href="\.\/([A-Za-z0-9-]+\.md)(#[^"]*)?"/g, (match, file, anchor) => {
      const target = repos[repo][file]
      if (!target) return match
      const page = target === 'index.html' ? '' : `${target.replace(/\.html$/, '')}/`
      const base = repo === 'roosevelt' ? '/docs/{currentVersion.roosevelt}' : `/docs/${repo}/{currentVersion.${repo}}`
      return `href="${base}/${page}${anchor || ''}"`
    })
  }

  // the html inside a page's article, made from the markdown it is built from; the old versions of the docs are rebuilt with this too, from the markdown as it stood in each version, so the configuration subpages are passed in rather than read from the current version
  function articleHTML (repo, fileToConvert, markdown, subpages) {
    let html = markdownToHTML(markdown)

    // the configuration index is the one page whose details element is worth keeping: everywhere else it exists only to give github a table of contents, but here it is the table of contents the page needs
    //
    // so rather than being dropped it is rewritten to point at this site's own pages, with the version left as a teddy variable so the same html serves both the latest and the numbered copy of the page
    if (repo === 'roosevelt' && fileToConvert === 'CONFIGURATION.md' && subpages.length) {
      const links = subpages.map(subpage => `      <li><a href="/docs/{currentVersion.roosevelt}/${subpage.page}/">${subpage.label}</a></li>`).join('\n')
      // showdown wraps the details element in a paragraph, and a nav inside a paragraph is not valid html, so the paragraph tags are replaced along with it
      html = html.replace(/(?:<p>\s*)?<details[^>]*>[\s\S]*?<\/details>(?:\s*<\/p>)?/i, `<nav class="toc">\n  <ul>\n${links}\n  </ul>\n</nav>`)
    }

    html = html.replace(/<details[^>]*>.*?<\/details>/gis, '') // remove <details open> from resulting output — that content is exclusive to viewing the file on github
    return rewriteDocLinks(html, repo)
  }

  // page titles for the main page for each of these projects
  const prettyNames = {
    'check-if-css-is-disabled': 'Check if CSS is disabled',
    'crossplatform-killport': 'Crossplatform killport',
    'express-browser-reload': 'Express browser reloader',
    'express-html-validator': 'Express HTML validator',
    'fallback-dependencies': 'Fallback dependencies',
    'minify-html-attributes': 'HTML attribute minifier',
    'multi-db-driver': 'Multi-DB Driver',
    'node-php-runner': 'Node.js PHP runner',
    roosevelt: 'Web Framework',
    'roosevelt-logger': 'Roosevelt logger',
    'progressively-enhance-web-components': 'SSR web components',
    'semantic-forms': 'Semantic Forms',
    'single-page-express': 'Single Page Express',
    'source-configs': 'Source Configs',
    teddy: 'Teddy'
  }

  // make the docs directory, which is where the pages for each project will be deposited and properly versioned
  if (!fs.existsSync('statics/pages/docs')) {
    fs.mkdirSync(path.normalize('statics/pages/docs'))
    logger.log('📁', 'roosevelt-website making new directory statics/pages/docs'.yellow)
  }

  // make the teddy templates for each repo
  for (const repo in repos) {
    const pkg = require(`./node_modules/docs-${repo}/package.json`)
    const version = pkg.version

    // copy preexisting templates from repos that already have some of their docs as teddy templates
    //
    // every html file in such a repo's pages directory is one of its docs pages, so reading that directory rather than listing the pages here means a repo that adds, renames, or drops a page needs no change to this site
    const templatesDir = path.normalize(`./node_modules/docs-${repo}/docs/statics/pages`)
    if (fs.existsSync(templatesDir)) {
      const templates = fs.readdirSync(templatesDir).filter(file => file.endsWith('.html'))
      const whichVersions = versionIsSkipped(repo, version) ? ['latest'] : ['latest', version]
      for (const dir of [`statics/pages/docs/${repo}`, ...whichVersions.map(whichVersion => `statics/pages/docs/${repo}/${whichVersion}`)]) {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(path.normalize(dir))
          logger.log('📁', `roosevelt-website making new directory ${dir}`.yellow)
        }
      }
      for (const template of templates) {
        for (const whichVersion of whichVersions) {
          const destination = path.normalize(`statics/pages/docs/${repo}/${whichVersion}/${template}`)
          copyTemplate(path.normalize(`${templatesDir}/${template}`), destination, repo, templates)
          logger.log('📝', `roosevelt-website writing new HTML file ${destination}`.green)
        }
      }
    }

    // convert markdown files in this repo to html
    for (const fileToConvert in repos[repo]) {
      let fileContents
      let fileToWrite = path.basename(fileToConvert, '.md') + '.html'
      try {
        fileContents = fs.readFileSync(`./node_modules/docs-${repo}/${fileToConvert}`, 'utf8')
      } catch (err) {
        logger.error(`Could not load ./node_modules/docs-${repo}/${fileToConvert}`)
        continue
      }
      let html = articleHTML(repo, fileToConvert, fileContents, configSubpages)

      // postprocess the generated html
      let pageTitle = path.basename(fileToConvert, '.md') // the file name alone, since a file kept in a subfolder of its repo is published alongside the rest of that repo's pages
      if (pageTitle === 'README') {
        pageTitle = prettyNames[repo] // so the page title is not README
        fileToWrite = 'index.html' // so the file is not README.html
      } else if (pageTitle === 'CHANGELOG') {
        pageTitle = 'Changelog' // so the page title is not CHANGELOG
        fileToWrite = 'changelog.html' // so the file is not CHANGELOG.html
      } else if (pageTitle === 'USAGE') {
        pageTitle = 'Usage' // so the page title is not USAGE
        fileToWrite = 'usage.html' // so the file is not USAGE.html
      } else if (pageTitle === 'CONFIGURATION') {
        pageTitle = 'Configuration' // so the page title is not CONFIGURATION
        fileToWrite = 'configuration.html' // so the file is not CONFIGURATION.html
      } else if (pageTitle === 'GET-STARTED') {
        pageTitle = 'Get started' // so the page title is not GET-STARTED
        fileToWrite = 'get-started.html' // so the file is not GET-STARTED.html
      } else if (pageTitle === 'CODING-APPS') {
        pageTitle = 'Coding apps' // so the page title is not CODING-APPS
        fileToWrite = 'coding-apps.html' // so the file is not CODING-APPS.html
      } else if (pageTitle === 'DEPLOYMENT') {
        pageTitle = 'Deployment' // so the page title is not DEPLOYMENT
        fileToWrite = 'deployment.html' // so the file is not DEPLOYMENT.html
      } else if (pageTitle === 'BENCHMARKS') {
        pageTitle = 'Benchmarks' // so the page title is not BENCHMARKS
        fileToWrite = 'benchmarks.html' // so the file is not BENCHMARKS.html
      } else if (pageTitle.startsWith('CONFIG-')) {
        // a subpage of the configuration docs; the label comes from the index's details element so it reads the same here as it does there
        const subpage = configSubpages.find(candidate => candidate.file === fileToConvert)
        pageTitle = `Configuration — ${subpage.navLabel}` // the shorter label, since a tab or a search result has even less room for the long one than the navigation does
        // naming configuration too, since "file paths" alone gives no hint of what these are
        fileToWrite = `${subpage.page}.html`
      }
      let pageId = pageTitle.replaceAll(' ', '-').toLowerCase() // pageId is used to set CSS ids, so it can't have spaces and lowercase is preferred
      if (fileToWrite !== 'index.html') { // any page that is not the main landing page
        // roosevelt's own pages skip this, because the site name in the layout already says which project they belong to; every other module needs naming
        if (repo !== 'roosevelt') pageTitle = prettyNames[repo] + ' — ' + pageTitle // give the page a subtitle
        pageId = repo + '-' + pageTitle.replaceAll(' ', '-').toLowerCase() // pageId needs to include the subtitle too
      }
      html = `<include src="layouts/main">
<arg pageTitle>${pageTitle}</arg>
<arg pageId>${pageId}</arg>
<arg pageContent><article>${html}</article></arg></include>` // wrap the generated html in the static site's template layout

      // write templates to the statics/pages folder
      if (repo === 'roosevelt') { // roosevelt docs get deposited directly into statics/pages/docs
        const redirectHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redirecting...</title>
  <meta http-equiv="refresh" content="0;url=/docs/latest/get-started/">
</head>
<body>
  <p id="redirecting">You are being redirected to <a href="/docs/latest/get-started/">/docs/latest/get-started/</a>. If the redirect does not happen automatically, click the link.</p>
</body>
</html>`
        if (!fs.existsSync('statics/pages/docs/index.html')) {
          fs.writeFileSync(path.normalize('statics/pages/docs/index.html'), redirectHtml)
          logger.log('📝', 'roosevelt-website writing new HTML file statics/pages/docs/index.html'.green)
        }
        if (!fs.existsSync('statics/pages/docs/latest')) {
          fs.mkdirSync(path.normalize('statics/pages/docs/latest'))
          logger.log('📁', 'roosevelt-website making new directory statics/pages/docs/latest'.yellow)
        }
        if (!fs.existsSync('statics/pages/docs/latest/index.html')) {
          fs.writeFileSync(path.normalize('statics/pages/docs/latest/index.html'), redirectHtml)
          logger.log('📝', 'roosevelt-website writing new HTML file statics/pages/docs/latest/index.html'.green)
        }
        if (!versionIsSkipped(repo, version) && !fs.existsSync(`statics/pages/docs/${version}`)) {
          fs.mkdirSync(path.normalize(`statics/pages/docs/${version}`))
          logger.log('📁', `roosevelt-website making new directory statics/pages/docs/${version}`.yellow)
        }
        if (!versionIsSkipped(repo, version) && !fs.existsSync(`statics/pages/docs/${version}/index.html`)) {
          fs.writeFileSync(path.normalize(`statics/pages/docs/${version}/index.html`), redirectHtml)
          logger.log('📝', `roosevelt-website writing new HTML file statics/pages/docs/${version}/index.html`.green)
        }
        fs.writeFileSync(path.normalize(`statics/pages/docs/latest/${fileToWrite}`), html)
        logger.log('📝', `roosevelt-website writing new HTML file statics/pages/docs/latest/${fileToWrite}`.green)
        if (!versionIsSkipped(repo, version)) {
          fs.writeFileSync(path.normalize(`statics/pages/docs/${version}/${fileToWrite}`), html)
          logger.log('📝', `roosevelt-website writing new HTML file statics/pages/docs/${version}/${fileToWrite}`.green)
        }
      } else { // the other projects' docs get deposited into statics/pages/docs/[repo-name]
        if (!fs.existsSync(`statics/pages/docs/${repo}`)) {
          fs.mkdirSync(path.normalize(`statics/pages/docs/${repo}`))
          logger.log('📁', `roosevelt-website making new directory statics/pages/docs/${repo}`.yellow)
        }
        if (!fs.existsSync(`statics/pages/docs/${repo}/index.html`)) {
          fs.writeFileSync(path.normalize(`statics/pages/docs/${repo}/index.html`), `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redirecting...</title>
  <meta http-equiv="refresh" content="0;url=/docs/${repo}/latest/">
</head>
<body>
  <p id="redirecting">You are being redirected to <a href="/docs/${repo}/latest/">/docs/${repo}/latest/</a>. If the redirect does not happen automatically, click the link.</p>
</body>
</html>`)
          logger.log('📝', `roosevelt-website writing new HTML file statics/pages/docs/${repo}/index.html`.green)
        }
        if (!fs.existsSync(`statics/pages/docs/${repo}/latest`)) {
          fs.mkdirSync(path.normalize(`statics/pages/docs/${repo}/latest`))
          logger.log('📁', `roosevelt-website making new directory statics/pages/docs/${repo}/latest`.yellow)
        }
        if (!versionIsSkipped(repo, version) && !fs.existsSync(`statics/pages/docs/${repo}/${version}`)) {
          fs.mkdirSync(path.normalize(`statics/pages/docs/${repo}/${version}`))
          logger.log('📁', `roosevelt-website making new directory statics/pages/docs/${repo}/${version}`.yellow)
        }
        fs.writeFileSync(path.normalize(`statics/pages/docs/${repo}/latest/${fileToWrite}`), html)
        logger.log('📝', `roosevelt-website writing new HTML file statics/pages/docs/${repo}/latest/${fileToWrite}`.green)
        if (!versionIsSkipped(repo, version)) {
          fs.writeFileSync(path.normalize(`statics/pages/docs/${repo}/${version}/${fileToWrite}`), html)
          logger.log('📝', `roosevelt-website writing new HTML file statics/pages/docs/${repo}/${version}/${fileToWrite}`.green)
        }
      }
    }
  }

  // the old versions of the docs are rebuilt too, from the markdown as it stood in each version, so that a fix to how markdown is turned into html reaches every version rather than only the newest
  //
  // fast mode skips this along with the rest of the old versions
  if (!fastMode) await rebuildOldVersions()

  // each module's repo is kept as a bare clone in .cache/docs-repos, which only has to be fetched from on later builds, and the markdown of every old version is read out of it
  //
  // a version's markdown is read from the last commit before the next tagged release, since docs are often edited between releases, and those edits belong to the version that was current when they were made
  //
  // the changelog is the exception: it is read from the version's own release tag, since the entries for the next release are written before it is tagged, so the commit before that tag would show them in the old version's changelog
  //
  // a version listed in frozenVersions is not rebuilt at all
  //
  // only the html inside each page's article is replaced; the rest of the page, such as its title, was decided when that version was current and is kept as it was
  //
  // anything that cannot be rebuilt is kept as it is committed rather than failing the build: a repo that cannot be fetched, such as when offline, a version with no newer tagged release, a changelog whose version has no tag of its own, or a page whose markdown that commit does not have
  async function rebuildOldVersions () {
    const { execFile } = require('child_process')
    const cacheDir = path.join(__dirname, '.cache', 'docs-repos')

    // runs git in one of the cached repos, which is always named outright; left to find the repo itself, git would look upward from a cached repo that has been damaged or emptied and land on this site's own repo instead
    //
    // a failure carries git's own explanation rather than only the command that failed
    const git = (gitDir, args, input) => new Promise((resolve, reject) => {
      const child = execFile('git', [...(gitDir ? [`--git-dir=${gitDir}`] : []), ...args], { cwd: cacheDir, encoding: 'buffer', maxBuffer: 1024 * 1024 * 1024 }, (err, stdout, stderr) => {
        if (!err) return resolve(stdout)
        err.message = stderr.toString().trim().split('\n').pop() || err.message.split('\n')[0]
        reject(err)
      })
      child.stdin.end(input)
    })
    fs.mkdirSync(cacheDir, { recursive: true })
    const dependencies = require('./package.json').dependencies
    const counts = { rebuilt: 0, unchanged: 0, kept: 0 }

    await Promise.all(Object.keys(repos).map(async repo => {
      // get the repo up to date, or clone it the first time
      //
      // a cached repo that is no longer whole, such as one whose files a tool stashing or cleaning ignored files has taken away, is cloned again rather than used
      //
      // the clone is made under another name and only renamed into place once it is whole, so an interrupted one is not mistaken for a finished one next time
      const repoDir = path.join(cacheDir, `${repo}.git`)
      if (fs.existsSync(repoDir)) {
        const whole = await git(repoDir, ['rev-parse', '--is-bare-repository']).then(output => output.toString().trim() === 'true', () => false)
        if (!whole) {
          logger.warn(`roosevelt-website found the cached copy of ${repo} damaged, so it is being cloned again`)
          fs.rmSync(repoDir, { recursive: true, force: true })
        }
      }
      try {
        if (fs.existsSync(repoDir)) {
          await git(repoDir, ['fetch', '--quiet', '--force', '--prune', 'origin', '+refs/heads/*:refs/heads/*', '+refs/tags/*:refs/tags/*'])
        } else {
          const partialDir = `${repoDir}.partial`
          fs.rmSync(partialDir, { recursive: true, force: true })
          await git(null, ['clone', '--quiet', '--bare', dependencies[`docs-${repo}`], partialDir])
          fs.renameSync(partialDir, repoDir)
        }
      } catch (err) {
        if (!fs.existsSync(repoDir)) {
          logger.warn(`roosevelt-website could not clone ${repo}, so its old versions are kept as they are: ${err.message}`)
          return
        }
        logger.warn(`roosevelt-website could not fetch ${repo}, so its old versions are rebuilt from the copy fetched last time: ${err.message}`)
      }

      // the release tags, oldest first, which say where each version ends
      const releases = (await git(repoDir, ['tag'])).toString().split('\n')
        .filter(tag => /^v?\d+\.\d+\.\d+/.test(tag))
        .map(tag => ({ tag, version: tag.replace(/^v/, '') }))
        .sort((a, b) => compareVersions(a.version, b.version))

      // every page of every old version that is made from markdown, which leaves out the pages copied in as teddy templates and the ones that only redirect
      const currentVersion = require(`./node_modules/docs-${repo}/package.json`).version // its pages were written above, from the module itself
      const versionsDir = repo === 'roosevelt' ? 'statics/pages/docs' : `statics/pages/docs/${repo}`
      const markdownFor = Object.fromEntries(Object.entries(repos[repo]).map(([markdown, page]) => [page, markdown]))
      const pages = []
      for (const version of fs.readdirSync(versionsDir)) {
        if (!/^\d+\.\d+\.\d+/.test(version) || version === currentVersion || versionIsSkipped(repo, version)) continue
        const frozen = (frozenVersions[repo] || []).includes(version)
        const nextRelease = releases.find(release => compareVersions(release.version, version) > 0)
        const commit = nextRelease && `${nextRelease.tag}~1` // the commit before the one tagged as the next release
        const ownRelease = releases.find(release => release.version === version)
        for (const page of fs.readdirSync(path.join(versionsDir, version))) {
          // a configuration subpage that a version had but the current one no longer lists is still found by its name
          const markdown = markdownFor[page] || (repo === 'roosevelt' && /^config-[a-z-]+\.html$/.test(page) ? page.replace(/\.html$/, '').toUpperCase() + '.md' : null)
          if (!markdown) continue
          const pageCommit = markdown === 'CHANGELOG.md' ? ownRelease?.tag : commit
          if (pageCommit && !frozen) pages.push({ version, page, markdown, commit: pageCommit })
          else counts.kept++
        }
      }
      if (!pages.length) return

      // read all of them at once, which is far quicker than asking git for each file in turn
      const output = await git(repoDir, ['cat-file', '--batch'], pages.map(page => `${page.commit}:${page.markdown}`).join('\n') + '\n')
      let offset = 0
      for (const page of pages) {
        const headerEnd = output.indexOf(10, offset)
        const header = output.toString('utf8', offset, headerEnd).split(' ')
        offset = headerEnd + 1
        if (header[1] !== 'blob') continue // that commit does not have this file
        const size = parseInt(header[2], 10)
        page.source = output.toString('utf8', offset, offset + size)
        offset += size + 1
      }

      for (const page of pages) {
        const file = path.join(versionsDir, page.version, page.page)
        const existing = fs.readFileSync(file, 'utf8')
        const parts = existing.match(/^([\s\S]*?<arg pageContent><article>)[\s\S]*(<\/article><\/arg><\/include>\s*)$/)
        if (!page.source || !parts) {
          counts.kept++
          continue
        }
        // at a release tag, a changelog may still start with a title the page's own title already gives, and with a next version section holding changes that were not part of that release, or only a placeholder for them; both are left out, as the current changelogs no longer have them
        if (page.markdown === 'CHANGELOG.md') page.source = page.source.replace(/^#\s[^\n]*\n+/, '').replace(/^## Next version\n[\s\S]*?(?=^## |(?![\s\S]))/m, '')
        const subpages = repo === 'roosevelt' && page.markdown === 'CONFIGURATION.md' ? configSubpagesFrom(page.source) : []
        const rebuilt = parts[1] + articleHTML(repo, page.markdown, page.source, subpages) + parts[2]
        if (rebuilt === existing) {
          counts.unchanged++
          continue
        }
        fs.writeFileSync(file, rebuilt)
        counts.rebuilt++
        logger.log('📝', `roosevelt-website rebuilding old HTML file ${file}`.green)
      }
    }))

    logger.log('📚', `roosevelt-website old versions of the docs: ${counts.rebuilt} pages rebuilt, ${counts.unchanged} already up to date, ${counts.kept} kept as they are`.green)
  }
}

// the params every entry point starts roosevelt with
function rooseveltParams () {
  const params = { onBeforeStatics, onStaticsRebuilt, sitemap: { urls: sitemapUrls } }
  if (fastMode) {
    params.html = { blocklist: oldVersionPages } // skip rendering the old versions of each module's docs
    console.log('🧸  Fast mode: building only the current version of each module\'s docs. The old versions already in the docs folder are left as they are. Build without --fast-mode before committing.'.yellow)
  }
  return params
}

// build the static site
const cheerio = require('cheerio')
async function build () {
  await require('roosevelt')(rooseveltParams()).init()
  finishBuild()
}

// builds the site, serves it, and rebuilds it as it is edited
//
// roosevelt does the watching, and works out which pages each edit affects, so there is nothing here that has to see the site's own structure to decide what to render
async function serve () {
  await require('roosevelt')(rooseveltParams()).startServer()
  finishBuild()
}

// the part of a build that is not roosevelt's to do
function finishBuild () {
  // create CNAME for github pages
  fs.writeFileSync('docs/CNAME', 'rooseveltframework.org')

  highlightCodeBlocks()
  buildSearchIndex()
  addContentSecurityPolicy()
}

// give each rendered page a content security policy that only lets it run the site's own script files and the inline scripts that are in it now
//
// github pages can't send headers, so it goes in a meta tag, which has to be written after the page is rendered because the inline scripts are allowed by the hash of their exact text as it was rendered, and a script that was changed, or injected into the page, wouldn't match
//
// a meta tag can't say where to report violations, so there is no report-uri or 'report-sample'; and there is no 'strict-dynamic', which would stop the page loading the script files its markup names
const crypto = require('crypto')
const cspMetaRegex = /<meta http-equiv="?Content-Security-Policy"?[^>]*>/i
const inlineScriptRegex = /<script>([\s\S]*?)<\/script>/gi
function addContentSecurityPolicy () {
  for (const fileName of fs.readdirSync('docs', { recursive: true })) {
    if (!fileName.endsWith('.html')) continue
    const file = path.join('docs', fileName)
    const html = fs.readFileSync(file, 'utf8')
    if (!/<head>/i.test(html)) continue // e.g. a fragment rather than a page
    const hashes = [...html.matchAll(inlineScriptRegex)].map(([, script]) => `'sha256-${crypto.createHash('sha256').update(script).digest('base64')}'`)
    const policy = [`script-src 'self' ${hashes.join(' ')}`.trim(), "object-src 'none'", "base-uri 'none'"].join('; ')
    const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`
    // it goes first in the head, ahead of every script it covers
    const withPolicy = cspMetaRegex.test(html) ? html.replace(cspMetaRegex, meta) : html.replace(/<head>/i, `<head>${meta}`)
    if (withPolicy !== html) fs.writeFileSync(file, withPolicy)
  }
}

// apply syntax highlighting to the rendered docs/ templates
const highlightLanguageAliases = { js: 'javascript', html: 'xml' } // highlight.js names the html grammar xml, and does not know js
const codeBlockRegex = /(<pre[^>]*>\s*<code([^>]*)>)([\s\S]*?)(<\/code>)/gi
function highlightCodeBlocks () {
  const hljs = require('highlight.js')

  for (const fileName of fs.readdirSync('docs', { recursive: true })) {
    if (!fileName.endsWith('.html')) continue
    const file = path.join('docs', fileName)
    const html = fs.readFileSync(file, 'utf8')
    if (!html.includes('<pre')) continue

    // only the code blocks are rewritten
    const highlighted = html.replace(codeBlockRegex, (block, openTags, codeAttributes, contents, closeTag) => {
      // skip pages that are already done
      if (/\bhljs\b/.test(codeAttributes)) return block

      // the class carries the language for every block the markdown converter wrote, e.g. class="language-javascript"
      const languageMatch = codeAttributes.match(/language-([\w+-]+)/i)
      const language = languageMatch && (highlightLanguageAliases[languageMatch[1].toLowerCase()] || languageMatch[1].toLowerCase())

      // the class goes on either way so that the blocks with no language on them still get the theme's background rather than the one inline code uses
      const highlightedAttributes = /\bclass=/i.test(codeAttributes)
        ? codeAttributes.replace(/class="([^"]*)"|class='([^']*)'|class=([^\s>]+)/i, (attribute, doubleQuoted, singleQuoted, unquoted) => `class="${(doubleQuoted ?? singleQuoted ?? unquoted).trim()} hljs"`)
        : codeAttributes + ' class="hljs"'
      const openTagsWithClass = openTags.replace(`<code${codeAttributes}>`, `<code${highlightedAttributes}>`)
      if (!language || !hljs.getLanguage(language)) return openTagsWithClass + contents + closeTag

      // the contents are entity encoded in the page, and highlight.js wants the source it was encoded from and does the encoding again itself
      const source = cheerio.load(contents, null, false).text()
      return openTagsWithClass + hljs.highlight(source, { language }).value + closeTag
    })

    if (highlighted !== html) fs.writeFileSync(file, highlighted)
  }
}

// fired after roosevelt rebuilds the static files, which it does as they are edited
//
// the index is derived from the rendered pages, so it only needs redoing when one of them changed
//
// it is redone in full rather than patched, because editing one page can change whether pages in every older version of the docs are stored as pointers to it
function onStaticsRebuilt (app, files) {
  const touchedAPage = files.some(file => path.relative(path.join(__dirname, 'statics'), file).split(path.sep)[0] === 'pages')
  if (touchedAPage) {
    highlightCodeBlocks() // the rerendered pages came back out of the templates unhighlighted
    buildSearchIndex()
    addContentSecurityPolicy() // and without their content security policy
  }
}

function buildSearchIndex () {
  // build the search index for client-side search
  //
  // it is split into one file for the current docs plus one file per old version of each module so that visitors only download the pages they can actually search from wherever they are, rather than every version of every module's docs on every page load
  const searchIndexDir = path.join('docs', 'js', 'search')
  if (!fastMode) fs.rmSync(searchIndexDir, { recursive: true, force: true }) // wipe it first so that deleted versions don't leave stale index files behind; in fast mode the old versions weren't rebuilt, so their index files are left alone too
  fs.mkdirSync(searchIndexDir, { recursive: true })

  const latestPages = [] // the site's own pages plus the current version of each module's docs
  const versionedPages = {} // the old versions of each module's docs, keyed by repo and version, e.g. `semantic-forms/5.1.3`
  for (const fileName of fs.readdirSync('docs', { recursive: true })) {
    const file = fileName.split(path.sep).join('/') // the index is consumed by the browser, so the paths in it need to be urls regardless of what os the site was built on
    if (!file.endsWith('.html')) continue

    // file the page under the version of the docs it belongs to; roosevelt's own docs are in docs/[version] while the other modules' docs are in docs/[repo-name]/[version]
    const shardMatch = file.match(/^docs\/(?:([^/]+)\/)?(\d+\.\d+\.\d+)\//)
    if (fastMode && shardMatch) continue // the old versions weren't rebuilt in fast mode, so their existing index files are still accurate

    const $ = cheerio.load(fs.readFileSync(path.join('docs/', file), 'utf8'))
    let title = $('title').text() // plain text, which the search results escape when they put it into the page
    if (title === 'Redirecting...') continue
    // the site's own name is dropped from search results, since every page carries it and it crowds out the part that tells them apart
    if (title.startsWith('Roosevelt Web Framework — ')) title = title.replace('Roosevelt Web Framework — ', '')
    if (file.includes('/latest/')) {
      title += ' (latest)'
    } else {
      // detect version numbers in the file path
      const versionMatch = file.match(/\/(\d+\.\d+\.\d+)\//) // matches version numbers like "1.0.0"
      if (versionMatch) {
        const versionNumber = versionMatch[1] // extract the version number
        title += ` (${versionNumber})`
      }
    }
    $('head, script, style, main header, #pages, footer, #redirecting').remove()
    const page = { file, title, text: $.text().replaceAll('\n', ' ') }

    if (shardMatch) {
      const shard = `${shardMatch[1] || 'roosevelt'}/${shardMatch[2]}`
      if (!versionedPages[shard]) versionedPages[shard] = []
      versionedPages[shard].push(page)
    } else latestPages.push(page)
  }

  // most pages don't change from one version of a module to the next, so any page in an old version of the docs that is identical to its counterpart in the current docs is stored as a pointer to that counterpart rather than as another copy of the same text
  const currentPagesByPath = {}
  for (const page of latestPages) currentPagesByPath[stripVersion(page.file)] = page
  for (const [shard, pages] of Object.entries(versionedPages)) {
    const entries = pages.map(page => {
      const currentPage = currentPagesByPath[stripVersion(page.file)]
      if (currentPage && currentPage.text === page.text) return { file: page.file, title: page.title, sameAs: currentPage.file }
      return page
    })
    fs.mkdirSync(path.join(searchIndexDir, path.dirname(shard)), { recursive: true })
    fs.writeFileSync(path.join(searchIndexDir, `${shard}.json`), JSON.stringify(entries))
  }
  fs.writeFileSync(path.join(searchIndexDir, 'latest.json'), JSON.stringify(latestPages))
  fs.rmSync(path.join('docs', 'js', 'siteTexts.js'), { force: true }) // replaced by the search index above
}

// the pages the sitemap lists, which are the ones search engines should send people to: the site's own pages and the current version of each module's docs
//
// roosevelt could list every page it builds by itself, but most of those are the wrong ones here: the old versions of each module's docs, which are kept for the people who need them rather than to be found, and the pages that only redirect to another, which a sitemap should never list
//
// so the list is made from the pages the build wrote instead, and each one is given the date its content last changed
function sitemapUrls () {
  const changedOn = lastChanged()
  const urls = []
  for (const fileName of fs.readdirSync('docs', { recursive: true })) {
    const file = fileName.split(path.sep).join('/')
    if (!file.endsWith('.html')) continue
    if (/^docs\/(?:[^/]+\/)?\d+\.\d+\.\d+\//.test(file)) continue // an old version of a module's docs, or the newest, whose copy under latest is the one listed
    if (/<meta[^>]+http-equiv=["']?refresh/i.test(fs.readFileSync(path.join('docs', file), 'utf8'))) continue // a page that only sends the visitor on to another

    const loc = urlOf(file)
    const lastmod = pageSources(loc).map(changedOn).filter(Boolean).sort().pop()
    urls.push(lastmod ? { loc, lastmod } : { loc })
  }
  return urls.sort((a, b) => a.loc.localeCompare(b.loc)) // in one order wherever it is made, rather than the order the filesystem lists them in
}

// the files in this repo a page's content comes from: its template, its model when it has one, and the data the model reads
//
// the layout and the navigation are left out on purpose. every page carries them, so counting them would give every page a new date whenever either changed, and search engines stop trusting a lastmod that moves when the content has not
const pageData = {
  'statics/pages/contributors.html': ['contributors.json']
}
function pageSources (url) {
  const page = url === '/' ? 'index' : url.slice(1, -1)
  const template = [`statics/pages/${page}.html`, `statics/pages/${page}/index.html`].find(file => fs.existsSync(file))
  if (!template) return []
  const stem = template.slice(0, -'.html'.length)
  return [template, `${stem}.js`, `${stem}.json`, ...(pageData[template] || [])]
}

// when each file a page's content comes from last changed, as a YYYY-MM-DD date, going by git
//
// the docs templates are committed, and they are only rewritten when the markdown they are made from changes, so the date of the last commit to one is when that page last changed. a file that has changed since its last commit is changing today, which is the date it will have once that change is committed
//
// without git, or with a shallow clone such as ci makes, the dates are unknown or wrong, so pages are listed without one rather than with a guess
function lastChanged () {
  const git = args => require('child_process').execFileSync('git', args, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 })
  const sources = ['statics/pages', 'contributors.json']
  const dates = {}
  try {
    if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') return () => undefined

    // newest commit first, so the first date seen for a file is the date it last changed
    for (const commit of git(['log', '--format=%x00%cs', '--name-only', '--', ...sources]).split('\0').slice(1)) {
      const [date, ...files] = commit.trim().split('\n')
      for (const file of files) if (file && !dates[file]) dates[file] = date
    }

    const today = new Date().toISOString().slice(0, 10)
    for (const line of git(['status', '--porcelain', '-uall', '--', ...sources]).split('\n')) {
      if (line) dates[line.slice(3).split(' -> ').pop()] = today
    }
  } catch {
    return () => undefined
  }
  return file => dates[file]
}

// removes the version number from a docs path so that the same page can be found across versions, e.g. both docs/latest/get-started/index.html and docs/0.31.5/get-started/index.html become docs/*/get-started/index.html
function stripVersion (file) {
  return file.replace(/\/(?:latest|\d+\.\d+\.\d+)\//, '/*/')
}

module.exports = {
  repos,
  onBeforeStatics,
  prebuild,
  highlightCodeBlocks,
  build,
  serve,
  compareVersions,
  stripVersion,
  urlOf,
  sitemapUrls
}

// running this file is what starts a build; requiring it does not, so the tests can read the helpers above without one
if (require.main === module) {
  // roosevelt writes the mode it resolved into NODE_ENV, and it reads NODE_ENV at a higher priority than the params it is constructed with
  //
  // so whichever roosevelt runs first in a process decides the mode for every one after it, which is why this is set before anything else rather than passed to the server below
  //
  // a --production-mode flag still wins, because roosevelt reads command line flags at a higher priority again
  process.env.NODE_ENV = process.env.NODE_ENV || 'development'

  ;(async () => {
    // this writes the templates the site's pages are built from, reading the docs out of each module's own repo
    //
    // it only needs doing once rather than on every rebuild, which is why it is here and not in a roosevelt event
    await prebuild()

    // roosevelt builds the site, and in development mode it also watches the files it was built from and renders the pages an edit affects
    if (process.argv.includes('--build')) await build()
    else await serve()
  })()
}
