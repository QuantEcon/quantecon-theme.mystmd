.PHONY: check build-theme build-zip build-book build-book-zip build-manual build-manual-zip

# Releases ship via the tag-triggered GitHub Release workflow
# (.github/workflows/release.yml) — see CONTRIBUTING.md "Releases".
#
# The lecture theme lives in the themes/lecture workspace; its bundle is still
# assembled at the repository root, in .deploy/$(THEME), so the test harness,
# the preview workflow and THEME_TEMPLATE paths are unchanged.

THEME = quantecon-theme
LECTURE = themes/lecture
VERSION = $(shell jq -r '.version' $(LECTURE)/package.json)

# The book theme (themes/book) ships separately, as $(BOOK_THEME).zip on
# `book-v*` tags (.github/workflows/release-book.yml).
BOOK_THEME = quantecon-theme-book
BOOK = themes/book
BOOK_VERSION = $(shell jq -r '.version' $(BOOK)/package.json)

# The manual theme (themes/manual), bundled separately as $(MANUAL_THEME).
MANUAL_THEME = quantecon-theme-manual
MANUAL = themes/manual
MANUAL_VERSION = $(shell jq -r '.version' $(MANUAL)/package.json)

check:
	@which jq > /dev/null || (echo "Error: the jq command is not available. Please install it first (brew install jq | apt-get install jq)." && exit 1)

# Assembles the release workflow's bundle into .deploy/$(THEME), which the
# visual/FOUC test harness serves directly (THEME_TEMPLATE=$$PWD/.deploy/$(THEME)).
# The bundle is two self-contained Vite builds (every dependency compiled in,
# so there is no `npm install` to run): server/, which `myst start` runs, and
# renderer/, which `myst build --html` runs (template.yml `build`).
build-theme: check
	rm -rf .deploy/$(THEME)
	mkdir -p .deploy/$(THEME)
	find $(LECTURE)/template -type f -exec cp {} .deploy/$(THEME) \;
	npm run prod:build -w $(LECTURE)
	cp -r $(LECTURE)/build/server .deploy/$(THEME)/server
	cp -r $(LECTURE)/build/renderer .deploy/$(THEME)/renderer
	cp $(LECTURE)/.env.prod .deploy/$(THEME)/.env.prod
	cp $(LECTURE)/CHANGELOG.md .deploy/$(THEME)/CHANGELOG.md
	sed -i.bak "s/VERSION/$(VERSION)/g" .deploy/$(THEME)/package.json && rm .deploy/$(THEME)/package.json.bak
	sed -E "s/^version: .*/version: $(VERSION)/" $(LECTURE)/template.yml > .deploy/$(THEME)/template.yml

# Zips the bundle for testing the release artifact locally, with the same
# contents the release workflow attaches to the GitHub Release.
build-zip: build-theme
	cd .deploy && rm -f $(THEME).zip && zip -rq $(THEME).zip $(THEME) -x "$(THEME)/node_modules/*" "$(THEME)/package-lock.json"
	@echo "Wrote .deploy/$(THEME).zip"

# The book theme's bundle, assembled into .deploy/$(BOOK_THEME) the same way:
# server/ and renderer/, both self-contained
# (point a book's `site.template` at that folder to try it).
build-book: check
	rm -rf .deploy/$(BOOK_THEME)
	mkdir -p .deploy/$(BOOK_THEME)
	find $(BOOK)/template -type f -exec cp {} .deploy/$(BOOK_THEME) \;
	npm run prod:build -w $(BOOK)
	cp -r $(BOOK)/build/server .deploy/$(BOOK_THEME)/server
	cp -r $(BOOK)/build/renderer .deploy/$(BOOK_THEME)/renderer
	cp $(BOOK)/.env.prod .deploy/$(BOOK_THEME)/.env.prod
	cp $(BOOK)/CHANGELOG.md .deploy/$(BOOK_THEME)/CHANGELOG.md
	sed -i.bak "s/VERSION/$(BOOK_VERSION)/g" .deploy/$(BOOK_THEME)/package.json && rm .deploy/$(BOOK_THEME)/package.json.bak
	sed -E "s/^version: .*/version: $(BOOK_VERSION)/" $(BOOK)/template.yml > .deploy/$(BOOK_THEME)/template.yml

build-book-zip: build-book
	cd .deploy && rm -f $(BOOK_THEME).zip && zip -rq $(BOOK_THEME).zip $(BOOK_THEME) -x "$(BOOK_THEME)/node_modules/*" "$(BOOK_THEME)/package-lock.json"
	@echo "Wrote .deploy/$(BOOK_THEME).zip"

# The manual theme's bundle, assembled into .deploy/$(MANUAL_THEME) the same
# way: server/ and renderer/, both self-contained
# (point a manual's `site.template` at that folder to try it).
build-manual: check
	rm -rf .deploy/$(MANUAL_THEME)
	mkdir -p .deploy/$(MANUAL_THEME)
	find $(MANUAL)/template -type f -exec cp {} .deploy/$(MANUAL_THEME) \;
	npm run prod:build -w $(MANUAL)
	cp -r $(MANUAL)/build/server .deploy/$(MANUAL_THEME)/server
	cp -r $(MANUAL)/build/renderer .deploy/$(MANUAL_THEME)/renderer
	cp $(MANUAL)/.env.prod .deploy/$(MANUAL_THEME)/.env.prod
	cp $(MANUAL)/CHANGELOG.md .deploy/$(MANUAL_THEME)/CHANGELOG.md
	sed -i.bak "s/VERSION/$(MANUAL_VERSION)/g" .deploy/$(MANUAL_THEME)/package.json && rm .deploy/$(MANUAL_THEME)/package.json.bak
	sed -E "s/^version: .*/version: $(MANUAL_VERSION)/" $(MANUAL)/template.yml > .deploy/$(MANUAL_THEME)/template.yml

build-manual-zip: build-manual
	cd .deploy && rm -f $(MANUAL_THEME).zip && zip -rq $(MANUAL_THEME).zip $(MANUAL_THEME) -x "$(MANUAL_THEME)/node_modules/*" "$(MANUAL_THEME)/package-lock.json"
	@echo "Wrote .deploy/$(MANUAL_THEME).zip"
