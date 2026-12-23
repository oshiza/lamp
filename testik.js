(function () {
    'use strict';

    if (typeof Lampa === 'undefined') return;

    function startStylishInterface() {
        if (!Lampa.Maker || !Lampa.Maker.map || !Lampa.Utils) return;
        if (window.plugin_interface_ready_v3) return;
        window.plugin_interface_ready_v3 = true;

        addStyles();
        addSettings();

        var mainMap = Lampa.Maker.map('Main');
        if (!mainMap || !mainMap.Items || !mainMap.Create) return;

        wrap(mainMap.Items, 'onInit', function (original, args) {
            if (original) original.apply(this, args);
            this.__newInterfaceEnabled = shouldUseNewInterface(this && this.object);
        });

        wrap(mainMap.Create, 'onCreate', function (original, args) {
            if (original) original.apply(this, args);
            if (!this.__newInterfaceEnabled) return;
            var state = ensureState(this);
            state.attach();
        });

        wrap(mainMap.Create, 'onCreateAndAppend', function (original, args) {
            var element = args && args[0];
            if (this.__newInterfaceEnabled && element) {
                prepareLineData(element);
            }
            return original ? original.apply(this, args) : undefined;
        });

        wrap(mainMap.Items, 'onAppend', function (original, args) {
            if (original) original.apply(this, args);
            if (!this.__newInterfaceEnabled) return;
            var item = args && args[0];
            var element = args && args[1];
            if (item && element) attachLineHandlers(this, item, element);
        });

        wrap(mainMap.Items, 'onDestroy', function (original, args) {
            if (this.__newInterfaceState) {
                this.__newInterfaceState.destroy();
                delete this.__newInterfaceState;
            }
            delete this.__newInterfaceEnabled;
            if (original) original.apply(this, args);
        });
    }

    function shouldUseNewInterface(object) {
        if (!object) return false;
        if (window.innerWidth < 767) return false;
        if (Lampa.Platform.screen('mobile')) return false;
        if (object.title === '\u0418\u0437\u0431\u0440\u0430\u043d\u043d\u043e\u0435') return false;
        if (Lampa.Storage.get('style_interface') === false || Lampa.Storage.get('style_interface') === 'false') return false;
        return true;
    }

    function ensureState(main) {
        if (main.__newInterfaceState) return main.__newInterfaceState;
        var state = createInterfaceState(main);
        main.__newInterfaceState = state;
        return state;
    }

    function createInterfaceState(main) {
        var info = new InterfaceInfo();
        info.create();

        var background = document.createElement('div');
        background.className = 'full-start__background';

        var state = {
            main: main,
            info: info,
            background: background,
            infoElement: null,
            backgroundTimer: null,
            backgroundLast: '',
            attached: false,
            slideTimer: null,
            slideList: [],
            slideIndex: 0,
            slideItemId: null,
            slideRequestId: null,
            slideCache: {},

            attach: function () {
                if (this.attached) return;
                var container = main.render(true);
                if (!container) return;

                container.classList.add('new-interface');
                if (!background.parentElement) {
                    container.insertBefore(background, container.firstChild || null);
                }

                var infoNode = info.render(true);
                this.infoElement = infoNode;

                if (infoNode && infoNode.parentNode !== container) {
                    if (background.parentElement === container) {
                        container.insertBefore(infoNode, background.nextSibling);
                    } else {
                        container.insertBefore(infoNode, container.firstChild || null);
                    }
                }

                if (main.scroll && typeof main.scroll.minus === 'function') {
                    main.scroll.minus(infoNode);
                }
                this.attached = true;
            },

            update: function (data) {
                if (!data) return;
                info.update(data);
                this.updateBackground(data);
            },

            updateBackground: function (data) {
                if (!data) return;
                var slideshowEnabled = Lampa.Storage.get('interface_slideshow') === true || Lampa.Storage.get('interface_slideshow') === 'true';
                var itemId = data.id;
                var mediaType = data.media_type === 'tv' || data.name || data.number_of_episodes ? 'tv' : 'movie';

                if (this.slideItemId === itemId && this.slideTimer) return;
                if (this.slideRequestId === itemId) return;

                this.stopSlideshow();

                var backdropUrl = data.backdrop_path ? Lampa.Api.img(data.backdrop_path, 'w1280') : '';
                if (backdropUrl && backdropUrl !== this.backgroundLast) {
                    this.backgroundLast = backdropUrl;
                    var bgEl = this.background;
                    bgEl.style.backgroundImage = 'url("' + backdropUrl + '")';
                    bgEl.classList.add('loaded');
                }

                if (!slideshowEnabled || !itemId) return;

                var self = this;
                if (this.slideCache[itemId]) {
                    this.startSlideshow(itemId, this.slideCache[itemId]);
                    return;
                }

                this.slideRequestId = itemId;
                var lang = Lampa.Storage.field('tmdb_lang') || 'ru';
                var incLang = lang + ',xx,null,en';
                var url = Lampa.TMDB.api(mediaType + '/' + itemId + '/images?api_key=' + Lampa.TMDB.key() + '&include_image_language=' + incLang);

                $.get(url, function (res) {
                    if (self.slideRequestId === itemId) self.slideRequestId = null;
                    if (!res || !res.backdrops || res.backdrops.length < 2) return;

                    var noLang = [], userLang = [], otherLang = [];
                    res.backdrops.forEach(function (img) {
                        if (!img.iso_639_1 || img.iso_639_1 === 'xx' || img.iso_639_1 === 'null') noLang.push(img);
                        else if (img.iso_639_1 === lang) userLang.push(img);
                        else otherLang.push(img);
                    });

                    var list = noLang.concat(userLang).concat(otherLang).slice(0, 15);
                    if (list.length < 2) return;

                    self.slideCache[itemId] = list;
                    self.startSlideshow(itemId, list);
                }).fail(function () {
                    if (self.slideRequestId === itemId) self.slideRequestId = null;
                });
            },

            startSlideshow: function (itemId, list) {
                var self = this;
                this.slideList = list;
                this.slideIndex = 0;
                this.slideItemId = itemId;

                if (this.slideTimer) {
                    clearInterval(this.slideTimer);
                    this.slideTimer = null;
                }

                this.slideTimer = setInterval(function () {
                    if (self.slideItemId !== itemId) {
                        self.stopSlideshow();
                        return;
                    }
                    self.slideIndex = (self.slideIndex + 1) % self.slideList.length;
                    var imgUrl = Lampa.TMDB.image('t/p/w1280' + self.slideList[self.slideIndex].file_path);
                    var bgEl = self.background;
                    if (!bgEl || !bgEl.parentNode) return;

                    bgEl.style.setProperty('transition', 'opacity 0.4s ease-in-out', 'important');
                    bgEl.offsetHeight;
                    bgEl.style.opacity = '0';

                    setTimeout(function () {
                        if (self.slideItemId !== itemId || !bgEl.parentNode) return;
                        var loader = new Image();
                        loader.onload = function () {
                            if (self.slideItemId !== itemId || !bgEl.parentNode) return;
                            bgEl.style.backgroundImage = 'url("' + imgUrl + '")';
                            requestAnimationFrame(function () {
                                requestAnimationFrame(function () {
                                    if (self.slideItemId !== itemId || !bgEl.parentNode) return;
                                    bgEl.style.setProperty('transition', 'opacity 0.4s ease-in-out', 'important');
                                    bgEl.offsetHeight;
                                    bgEl.style.opacity = '1';
                                });
                            });
                        };
                        loader.onerror = function () {
                            if (bgEl.parentNode) bgEl.style.opacity = '1';
                        };
                        loader.src = imgUrl;
                    }, 420);
                }, 5000);
            },

            stopSlideshow: function () {
                if (this.slideTimer) {
                    clearInterval(this.slideTimer);
                    this.slideTimer = null;
                }
                this.slideList = [];
                this.slideIndex = 0;
                this.slideItemId = null;
                this.slideRequestId = null;
                if (this.background) this.background.style.opacity = '1';
            },
            reset: function () {
                this.stopSlideshow();
                info.empty();
            },

            destroy: function () {
                this.stopSlideshow();
                clearTimeout(this.backgroundTimer);
                info.destroy();
                var container = main.render(true);
                if (container) container.classList.remove('new-interface');
                if (this.infoElement && this.infoElement.parentNode) {
                    this.infoElement.parentNode.removeChild(this.infoElement);
                }
                if (this.background && this.background.parentNode) {
                    this.background.parentNode.removeChild(this.background);
                }
                this.attached = false;
            }
        };

        return state;
    }

    function prepareLineData(element) {
        if (!element) return;
        var cardStyle = Lampa.Storage.get('wide_post') !== false ? 'wide' : 'small';
        if (Array.isArray(element.results)) {
            element.results.forEach(function (item) {
                if (!item) return;
                item.params = item.params || {};
                item.params.style = item.params.style || {};
                item.params.style.name = cardStyle;
            });
        }
    }

    function applyCardBackdrop(card) {
        if (!card || Lampa.Storage.get('wide_post') === false) return;
        var el = typeof card.render === 'function' ? card.render(true) : null;
        if (!el) return;
        el.classList.remove('card--small');
        el.classList.add('card--wide');
        if (card.data && card.data.backdrop_path) {
            var img = el.querySelector('.card__img');
            if (img) {
                var wideSrc = Lampa.Api.img(card.data.backdrop_path, 'w500');
                if (img.getAttribute('src') !== wideSrc) img.setAttribute('src', wideSrc);
            }
        }
    }

    function decorateCard(state, card) {
        if (!card || card.__newInterfaceCard || typeof card.use !== 'function' || !card.data) return;
        card.__newInterfaceCard = true;
        var isWide = Lampa.Storage.get('wide_post') !== false;
        card.params = card.params || {};
        card.params.style = card.params.style || {};
        card.params.style.name = isWide ? 'wide' : 'small';

        card.use({
            onFocus: function () { state.update(card.data); },
            onHover: function () { state.update(card.data); },
            onTouch: function () { state.update(card.data); },
            onVisible: function () { applyCardBackdrop(card); },
            onUpdate: function () { applyCardBackdrop(card); },
            onDestroy: function () { delete card.__newInterfaceCard; }
        });

        applyCardBackdrop(card);
    }

    function getCardData(card, element, index) {
        index = index || 0;
        if (card && card.data) return card.data;
        if (element && Array.isArray(element.results)) return element.results[index] || element.results[0];
        return null;
    }

    function getDomCardData(node) {
        if (!node) return null;
        var current = node && node.jquery ? node[0] : node;
        while (current && !current.card_data) {
            current = current.parentNode;
        }
        return current && current.card_data ? current.card_data : null;
    }

    function getFocusedCardData(line) {
        var container = line && typeof line.render === 'function' ? line.render(true) : null;
        if (!container || !container.querySelector) return null;
        var focus = container.querySelector('.selector.focus') || container.querySelector('.focus');
        return getDomCardData(focus);
    }

    function updateLineBreadcrumb(main, line, element) {
        var container = line && typeof line.render === 'function' ? line.render(true) : null;
        if (!container) return;
        var titleEl = container.querySelector('.items-line__title');
        if (!titleEl) return;
        if (!titleEl.__origTitle) {
            titleEl.__origTitle = (element && element.title ? element.title : titleEl.textContent || '').trim();
        }
        var parentTitle = (main && main.object && main.object.title ? main.object.title : '').trim();
        if (parentTitle && titleEl.__origTitle && parentTitle.toLowerCase() !== titleEl.__origTitle.toLowerCase()) {
            titleEl.textContent = parentTitle + ' \u2014 ' + titleEl.__origTitle;
        }
    }

    function attachLineHandlers(main, line, element) {
        if (line.__newInterfaceLine) return;
        line.__newInterfaceLine = true;

        var state = ensureState(main);
        var applyToCard = function (card) { decorateCard(state, card); };

        updateLineBreadcrumb(main, line, element);

        line.use({
            onInstance: function (card) { applyToCard(card); },
            onActive: function (card, itemData) {
                updateLineBreadcrumb(main, line, element);
                var current = getCardData(card, itemData);
                if (current) state.update(current);
            },
            onToggle: function () {
                updateLineBreadcrumb(main, line, element);
                setTimeout(function () {
                    var domData = getFocusedCardData(line);
                    if (domData) state.update(domData);
                }, 32);
            },
            onMore: function () { state.reset(); },
            onDestroy: function () {
                state.reset();
                delete line.__newInterfaceLine;
            }
        });

        if (Array.isArray(line.items) && line.items.length) {
            line.items.forEach(applyToCard);
        }

        if (line.last) {
            var lastData = getDomCardData(line.last);
            if (lastData) state.update(lastData);
        }
    }

    function wrap(target, method, handler) {
        if (!target) return;
        var original = typeof target[method] === 'function' ? target[method] : null;
        target[method] = function () {
            var args = Array.prototype.slice.call(arguments);
            return handler.call(this, original, args);
        };
    }
    function addStyles() {
        if (addStyles.added) return;
        addStyles.added = true;

        var sh = 'text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85), 1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000;';
        var bgCss = '.new-interface .full-start__background { position: absolute; top: -5em; left: 0; width: 100%; height: 108%; background-size: cover; background-position: center; background-repeat: no-repeat; z-index: 0; opacity: 0; transition: opacity 0.4s ease-in-out; } .new-interface .full-start__background.loaded { opacity: 1; } .new-interface .items-line__title { font-weight: 600 !important; ' + sh + ' }';
        var isWide = Lampa.Storage.get('wide_post') !== false;

        var css = isWide
            ? bgCss + '.new-interface .card:not(.card--wide), .new-interface .card.card--wide { width: 18.2em !important; } .new-interface .card .card__view { padding-bottom: 56% !important; } .new-interface-info { position: relative; padding: 1.5em; height: 22.8em; } .new-interface-info__body { width: 88%; padding-top: 0.2em; } .new-interface-info__head { color: rgba(255, 255, 255, 0.85); margin-bottom: 0.7em; font-size: 1.25em; font-weight: 600; min-height: 1em; ' + sh + ' } .new-interface-info__head span { color: #fff; } .new-interface-info__title { font-size: 2em; font-weight: 700; margin-bottom: 0.35em; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; margin-left: -0.03em; line-height: 1.3; ' + sh + ' } .new-interface-info__details { margin-bottom: 1.1em; display: flex; align-items: center; flex-wrap: wrap; min-height: 1.9em; font-size: 1.1em; font-weight: 600; ' + sh + ' } .new-interface-info__split { margin: 0 0.9em; font-size: 0.7em; } .new-interface-info__description { font-size: 1.3em; font-weight: 500; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; width: 86%; ' + sh + ' } .new-interface .card-more__box { padding-bottom: 85% !important; } .new-interface .full-start__rate { font-size: 1.3em; margin-right: 0; font-weight: 700; } .new-interface .card__promo { display: none; } .new-interface .card.card--wide .card-watched, .new-interface .card .card__age, .new-interface .card .card__title { display: none !important; } body.light--version .new-interface-info__body { width: 82%; padding-top: 1em; } body.light--version .new-interface-info { height: 22.8em; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.focus .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.focus .card__view { animation: animation-card-focus 0.2s; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.animate-trigger-enter .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.animate-trigger-enter .card__view { animation: animation-trigger-enter 0.2s forwards; }'
            : bgCss + '.new-interface .card:not(.card--wide), .new-interface .card.card--wide { width: 8.7em !important; } .new-interface .card .card__view { padding-bottom: 150% !important; } .new-interface-info { position: relative; padding: 1.5em; height: 18.4em; } .new-interface-info__body { width: 88%; padding-top: 0.8em; } .new-interface-info__head { color: rgba(255, 255, 255, 0.85); margin-bottom: 0.2em; font-size: 1.25em; font-weight: 600; min-height: 1em; ' + sh + ' } .new-interface-info__head span { color: #fff; } .new-interface-info__title { font-size: 1.8em; font-weight: 700; margin-bottom: 0.3em; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; margin-left: -0.03em; line-height: 1.3; ' + sh + ' } .new-interface-info__details { margin-bottom: 1.1em; display: flex; align-items: center; flex-wrap: wrap; min-height: 1.9em; font-size: 1.1em; font-weight: 600; ' + sh + ' } .new-interface-info__split { margin: 0 0.9em; font-size: 0.7em; } .new-interface-info__description { font-size: 1.2em; font-weight: 500; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; width: 86%; ' + sh + ' } .new-interface .card-more__box { padding-bottom: 150% !important; } .new-interface .full-start__rate { font-size: 1.2em; margin-right: 0; font-weight: 700; } .new-interface .card__promo { display: none; } .new-interface .card.card--wide .card-watched, .new-interface .card .card__age, .new-interface .card .card__title { display: none !important; } body.light--version .new-interface-info__body { width: 82%; padding-top: 1em; } body.light--version .new-interface-info { height: 22.8em; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.focus .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.focus .card__view { animation: animation-card-focus 0.2s; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.animate-trigger-enter .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.animate-trigger-enter .card__view { animation: animation-trigger-enter 0.2s forwards; }';

        Lampa.Template.add('new_interface_style_v3', '\x3cstyle\x3e' + css + '\x3c/style\x3e');
        $('body').append(Lampa.Template.get('new_interface_style_v3', {}, true));
    }

    function InterfaceInfo() {
        this.html = null;
        this.timer = null;
        var NetClass = Lampa.Request || Lampa.Reguest;
        this.network = new NetClass();
        this.loaded = {};
        this.currentUrl = null;
    }

    InterfaceInfo.prototype.create = function () {
        this.html = $(
            '\x3cdiv class="new-interface-info"\x3e' +
                '\x3cdiv class="new-interface-info__body"\x3e' +
                    '\x3cdiv class="new-interface-info__head"\x3e\x3c/div\x3e' +
                    '\x3cdiv class="new-interface-info__title"\x3e\x3c/div\x3e' +
                    '\x3cdiv class="new-interface-info__details"\x3e\x3c/div\x3e' +
                    '\x3cdiv class="new-interface-info__description"\x3e\x3c/div\x3e' +
                '\x3c/div\x3e' +
            '\x3c/div\x3e'
        );
    };

    InterfaceInfo.prototype.render = function (js) {
        if (!this.html) this.create();
        return js ? this.html[0] : this.html;
    };

    InterfaceInfo.prototype.update = function (data) {
        if (!data || !this.html) return;
        this.html.find('.new-interface-info__head,.new-interface-info__details').text('---');

        if (Lampa.Storage.get('logo_card_style') !== false) {
            var mediaType = data.name ? 'tv' : 'movie';
            var apiKey = Lampa.TMDB.key();
            var url = Lampa.TMDB.api(mediaType + '/' + data.id + '/images?api_key=' + apiKey + '&language=' + Lampa.Storage.get('language'));
            var self = this;

            $.get(url, function (res) {
                if (!self.html) return;
                if (res && res.logos && res.logos[0]) {
                    var logoPath = res.logos[0].file_path;
                    if (logoPath !== '') {
                        var imgSrc = Lampa.TMDB.image('t/p/w500' + logoPath.replace('.svg', '.png'));
                        var imgHtml = Lampa.Storage.get('desc') !== false
                            ? '\x3cimg style="margin-top: 0.2em; margin-bottom: 0.1em; max-height: 0.9em; max-width: 4.5em;" src="' + imgSrc + '" /\x3e'
                            : '\x3cimg style="margin-top: 0.2em; margin-bottom: 0.1em; max-height: 1.4em; max-width: 4.5em;" src="' + imgSrc + '" /\x3e';
                        self.html.find('.new-interface-info__title').html(imgHtml);
                    } else {
                        self.html.find('.new-interface-info__title').text(data.title || data.name || '');
                    }
                } else {
                    self.html.find('.new-interface-info__title').text(data.title || data.name || '');
                }
            });
        } else {
            this.html.find('.new-interface-info__title').text(data.title || data.name || '');
        }

        if (Lampa.Storage.get('desc') !== false) {
            this.html.find('.new-interface-info__description').text(data.overview || Lampa.Lang.translate('full_notext'));
        }

        Lampa.Background.change(Lampa.Api.img(data.backdrop_path, 'w200'));
        this.load(data);
    };

    InterfaceInfo.prototype.load = function (data) {
        if (!data || !data.id) return;
        var source = data.source || 'tmdb';
        if (source !== 'tmdb' && source !== 'cub') return;
        if (!Lampa.TMDB || typeof Lampa.TMDB.api !== 'function' || typeof Lampa.TMDB.key !== 'function') return;

        var mediaType = data.media_type === 'tv' || data.name ? 'tv' : 'movie';
        var lang = Lampa.Storage.get('language');
        var url = Lampa.TMDB.api(mediaType + '/' + data.id + '?api_key=' + Lampa.TMDB.key() + '&append_to_response=content_ratings,release_dates&language=' + lang);

        this.currentUrl = url;
        if (this.loaded[url]) {
            this.draw(this.loaded[url]);
            return;
        }

        clearTimeout(this.timer);
        var self = this;
        this.timer = setTimeout(function () {
            self.network.clear();
            self.network.timeout(5000);
            self.network.silent(url, function (res) {
                self.loaded[url] = res;
                if (self.currentUrl === url) self.draw(res);
            });
        }, 100);
    };
    function addStyles() {
        if (addStyles.added) return;
        addStyles.added = true;

        var sh = 'text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85), 1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000;';
        var bgCss = '.new-interface .full-start__background { position: absolute; top: -5em; left: 0; width: 100%; height: 108%; background-size: cover; background-position: center; background-repeat: no-repeat; z-index: 0; opacity: 0; transition: opacity 0.4s ease-in-out; } .new-interface .full-start__background.loaded { opacity: 1; } .new-interface .items-line__title { font-weight: 600 !important; ' + sh + ' }';
        var isWide = Lampa.Storage.get('wide_post') !== false;

        var css = isWide
            ? bgCss + '.new-interface .card:not(.card--wide), .new-interface .card.card--wide { width: 18.2em !important; } .new-interface .card .card__view { padding-bottom: 56% !important; } .new-interface-info { position: relative; padding: 1.5em; height: 22.8em; } .new-interface-info__body { width: 88%; padding-top: 0.2em; } .new-interface-info__head { color: rgba(255, 255, 255, 0.85); margin-bottom: 0.7em; font-size: 1.25em; font-weight: 600; min-height: 1em; ' + sh + ' } .new-interface-info__head span { color: #fff; } .new-interface-info__title { font-size: 2em; font-weight: 700; margin-bottom: 0.35em; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; margin-left: -0.03em; line-height: 1.3; ' + sh + ' } .new-interface-info__details { margin-bottom: 1.1em; display: flex; align-items: center; flex-wrap: wrap; min-height: 1.9em; font-size: 1.1em; font-weight: 600; ' + sh + ' } .new-interface-info__split { margin: 0 0.9em; font-size: 0.7em; } .new-interface-info__description { font-size: 1.3em; font-weight: 500; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; width: 86%; ' + sh + ' } .new-interface .card-more__box { padding-bottom: 85% !important; } .new-interface .full-start__rate { font-size: 1.3em; margin-right: 0; font-weight: 700; } .new-interface .card__promo { display: none; } .new-interface .card.card--wide .card-watched, .new-interface .card .card__age, .new-interface .card .card__title { display: none !important; } body.light--version .new-interface-info__body { width: 82%; padding-top: 1em; } body.light--version .new-interface-info { height: 22.8em; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.focus .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.focus .card__view { animation: animation-card-focus 0.2s; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.animate-trigger-enter .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.animate-trigger-enter .card__view { animation: animation-trigger-enter 0.2s forwards; }'
            : bgCss + '.new-interface .card:not(.card--wide), .new-interface .card.card--wide { width: 8.7em !important; } .new-interface .card .card__view { padding-bottom: 150% !important; } .new-interface-info { position: relative; padding: 1.5em; height: 18.4em; } .new-interface-info__body { width: 88%; padding-top: 0.8em; } .new-interface-info__head { color: rgba(255, 255, 255, 0.85); margin-bottom: 0.2em; font-size: 1.25em; font-weight: 600; min-height: 1em; ' + sh + ' } .new-interface-info__head span { color: #fff; } .new-interface-info__title { font-size: 1.8em; font-weight: 700; margin-bottom: 0.3em; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; margin-left: -0.03em; line-height: 1.3; ' + sh + ' } .new-interface-info__details { margin-bottom: 1.1em; display: flex; align-items: center; flex-wrap: wrap; min-height: 1.9em; font-size: 1.1em; font-weight: 600; ' + sh + ' } .new-interface-info__split { margin: 0 0.9em; font-size: 0.7em; } .new-interface-info__description { font-size: 1.2em; font-weight: 500; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; width: 86%; ' + sh + ' } .new-interface .card-more__box { padding-bottom: 150% !important; } .new-interface .full-start__rate { font-size: 1.2em; margin-right: 0; font-weight: 700; } .new-interface .card__promo { display: none; } .new-interface .card.card--wide .card-watched, .new-interface .card .card__age, .new-interface .card .card__title { display: none !important; } body.light--version .new-interface-info__body { width: 82%; padding-top: 1em; } body.light--version .new-interface-info { height: 22.8em; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.focus .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.focus .card__view { animation: animation-card-focus 0.2s; } body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.animate-trigger-enter .card__view, body.advanced--animation:not(.no--animation) .new-interface .card.card--small.animate-trigger-enter .card__view { animation: animation-trigger-enter 0.2s forwards; }';

        Lampa.Template.add('new_interface_style_v3', '\x3cstyle\x3e' + css + '\x3c/style\x3e');
        $('body').append(Lampa.Template.get('new_interface_style_v3', {}, true));
    }

    function InterfaceInfo() {
        this.html = null;
        this.timer = null;
        var NetClass = Lampa.Request || Lampa.Reguest;
        this.network = new NetClass();
        this.loaded = {};
        this.currentUrl = null;
    }

    InterfaceInfo.prototype.create = function () {
        this.html = $(
            '\x3cdiv class="new-interface-info"\x3e' +
                '\x3cdiv class="new-interface-info__body"\x3e' +
                    '\x3cdiv class="new-interface-info__head"\x3e\x3c/div\x3e' +
                    '\x3cdiv class="new-interface-info__title"\x3e\x3c/div\x3e' +
                    '\x3cdiv class="new-interface-info__details"\x3e\x3c/div\x3e' +
                    '\x3cdiv class="new-interface-info__description"\x3e\x3c/div\x3e' +
                '\x3c/div\x3e' +
            '\x3c/div\x3e'
        );
    };

    InterfaceInfo.prototype.render = function (js) {
        if (!this.html) this.create();
        return js ? this.html[0] : this.html;
    };

    InterfaceInfo.prototype.update = function (data) {
        if (!data || !this.html) return;
        this.html.find('.new-interface-info__head,.new-interface-info__details').text('---');

        if (Lampa.Storage.get('logo_card_style') !== false) {
            var mediaType = data.name ? 'tv' : 'movie';
            var apiKey = Lampa.TMDB.key();
            var url = Lampa.TMDB.api(mediaType + '/' + data.id + '/images?api_key=' + apiKey + '&language=' + Lampa.Storage.get('language'));
            var self = this;

            $.get(url, function (res) {
                if (!self.html) return;
                if (res && res.logos && res.logos[0]) {
                    var logoPath = res.logos[0].file_path;
                    if (logoPath !== '') {
                        var imgSrc = Lampa.TMDB.image('t/p/w500' + logoPath.replace('.svg', '.png'));
                        var imgHtml = Lampa.Storage.get('desc') !== false
                            ? '\x3cimg style="margin-top: 0.2em; margin-bottom: 0.1em; max-height: 0.9em; max-width: 4.5em;" src="' + imgSrc + '" /\x3e'
                            : '\x3cimg style="margin-top: 0.2em; margin-bottom: 0.1em; max-height: 1.4em; max-width: 4.5em;" src="' + imgSrc + '" /\x3e';
                        self.html.find('.new-interface-info__title').html(imgHtml);
                    } else {
                        self.html.find('.new-interface-info__title').text(data.title || data.name || '');
                    }
                } else {
                    self.html.find('.new-interface-info__title').text(data.title || data.name || '');
                }
            });
        } else {
            this.html.find('.new-interface-info__title').text(data.title || data.name || '');
        }

        if (Lampa.Storage.get('desc') !== false) {
            this.html.find('.new-interface-info__description').text(data.overview || Lampa.Lang.translate('full_notext'));
        }

        Lampa.Background.change(Lampa.Api.img(data.backdrop_path, 'w200'));
        this.load(data);
    };

    InterfaceInfo.prototype.load = function (data) {
        if (!data || !data.id) return;
        var source = data.source || 'tmdb';
        if (source !== 'tmdb' && source !== 'cub') return;
        if (!Lampa.TMDB || typeof Lampa.TMDB.api !== 'function' || typeof Lampa.TMDB.key !== 'function') return;

        var mediaType = data.media_type === 'tv' || data.name ? 'tv' : 'movie';
        var lang = Lampa.Storage.get('language');
        var url = Lampa.TMDB.api(mediaType + '/' + data.id + '?api_key=' + Lampa.TMDB.key() + '&append_to_response=content_ratings,release_dates&language=' + lang);

        this.currentUrl = url;
        if (this.loaded[url]) {
            this.draw(this.loaded[url]);
            return;
        }

        clearTimeout(this.timer);
        var self = this;
        this.timer = setTimeout(function () {
            self.network.clear();
            self.network.timeout(5000);
            self.network.silent(url, function (res) {
                self.loaded[url] = res;
                if (self.currentUrl === url) self.draw(res);
            });
        }, 100);
    };
    InterfaceInfo.prototype.draw = function (movie) {
        if (!movie || !this.html) return;

        var year = ((movie.release_date || movie.first_air_date || '0000') + '').slice(0, 4);
        var rate = parseFloat((movie.vote_average || 0) + '').toFixed(1);
        var head = [];
        var details = [];
        var countries = Lampa.Api.sources.tmdb.parseCountries(movie);
        var pg = Lampa.Api.sources.tmdb.parsePG(movie);

        if (year !== '0000') head.push('\x3cspan\x3e' + year + '\x3c/span\x3e');
        if (countries.length > 0) head.push(countries.join(', '));

        if (Lampa.Storage.get('rat') !== false && rate > 0) {
            details.push(window.color_vote
                ? '\x3cdiv class="full-start__rate rate--tmdb"\x3e\x3cdiv\x3e' + rate + '\x3c/div\x3e\x3cspan class="source--name"\x3eTMDB\x3c/span\x3e\x3c/div\x3e'
                : '\x3cdiv class="full-start__rate"\x3e\x3cdiv\x3e' + rate + '\x3c/div\x3e\x3cdiv\x3eTMDB\x3c/div\x3e\x3c/div\x3e');
        }

        if (Lampa.Storage.get('ganr') !== false && movie.genres && movie.genres.length > 0) {
            details.push(movie.genres.map(function (g) { return Lampa.Utils.capitalizeFirstLetter(g.name); }).join(' | '));
        }

        if (Lampa.Storage.get('vremya') !== false && movie.runtime) {
            details.push(Lampa.Utils.secondsToTime(movie.runtime * 60, true));
        }

        if (Lampa.Storage.get('seas') !== false && movie.number_of_seasons) {
            details.push('\x3cspan class="full-start__pg" style="font-size: 0.9em;"\x3e\u0421\u0435\u0437\u043e\u043d\u043e\u0432 ' + movie.number_of_seasons + '\x3c/span\x3e');
        }

        if (Lampa.Storage.get('eps') !== false && movie.number_of_episodes) {
            details.push('\x3cspan class="full-start__pg" style="font-size: 0.9em;"\x3e\u042d\u043f\u0438\u0437\u043e\u0434\u043e\u0432 ' + movie.number_of_episodes + '\x3c/span\x3e');
        }

        if (Lampa.Storage.get('year_ogr') !== false && pg) {
            details.push('\x3cspan class="full-start__pg" style="font-size: 0.9em;"\x3e' + pg + '\x3c/span\x3e');
        }

        if (Lampa.Storage.get('status') !== false && movie.status) {
            var st = { released: '\u0412\u044b\u043f\u0443\u0449\u0435\u043d\u043d\u044b\u0439', ended: '\u0417\u0430\u043a\u043e\u043d\u0447\u0435\u043d', 'returning series': '\u041e\u043d\u0433\u043e\u0438\u043d\u0433', canceled: '\u041e\u0442\u043c\u0435\u043d\u0435\u043d\u043e', 'post production': '\u0417\u0430\u043f\u043b\u0430\u043d\u0438\u0440\u043e\u0432\u0430\u043d\u043e', planned: '\u0421\u043a\u043e\u0440\u043e', 'in production': '\u0412 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435' }[movie.status.toLowerCase()] || movie.status;
            if (st) details.push('\x3cspan class="full-start__status" style="font-size: 0.9em;"\x3e' + st + '\x3c/span\x3e');
        }

        this.html.find('.new-interface-info__head').empty().append(head.join(', '));
        this.html.find('.new-interface-info__details').html(details.join('\x3cspan class="new-interface-info__split"\x3e&#9679;\x3c/span\x3e'));
    };

    InterfaceInfo.prototype.empty = function () {
        if (this.html) this.html.find('.new-interface-info__head,.new-interface-info__details').text('---');
    };

    InterfaceInfo.prototype.destroy = function () {
        clearTimeout(this.timer);
        this.network.clear();
        this.loaded = {};
        this.currentUrl = null;
        if (this.html) { this.html.remove(); this.html = null; }
    };

    function addSettings() {
        Lampa.Settings.listener.follow('open', function (e) {
            if (e.name === 'main') {
                if (!Lampa.Settings.main().render().find('[data-component="style_interface"]').length) {
                    Lampa.SettingsApi.addComponent({ component: 'style_interface', name: '\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 \u044d\u043b\u0435\u043c\u0435\u043d\u0442\u043e\u0432' });
                }
                Lampa.Settings.main().update();
                Lampa.Settings.main().render().find('[data-component="style_interface"]').addClass('hide');
            }
        });

        Lampa.SettingsApi.addParam({
            component: 'interface',
            param: { name: 'style_interface', type: 'trigger', default: true },
            field: { name: '\u0421\u0442\u0438\u043b\u044c\u043d\u044b\u0439 \u0438\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441', description: '\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 \u044d\u043b\u0435\u043c\u0435\u043d\u0442\u043e\u0432' },
            onRender: function (el) {
                setTimeout(function () { $('.settings-param > div:contains("\u0421\u0442\u0438\u043b\u044c\u043d\u044b\u0439 \u0438\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441")').parent().insertAfter($('div[data-name="interface_size"]')); }, 0);
                el.on('hover:enter', function () {
                    Lampa.Settings.create('style_interface');
                    Lampa.Controller.enabled().controller.back = function () { Lampa.Settings.create('interface'); };
                });
            }
        });

        var opts = [
            ['wide_post', true, '\u0428\u0438\u0440\u043e\u043a\u0438\u0435 \u043f\u043e\u0441\u0442\u0435\u0440\u044b'],
            ['logo_card_style', true, '\u041b\u043e\u0433\u043e\u0442\u0438\u043f \u0432\u043c\u0435\u0441\u0442\u043e \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u044f'],
            ['desc', true, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435'],
            ['status', true, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0441\u0442\u0430\u0442\u0443\u0441 \u0444\u0438\u043b\u044c\u043c\u0430/\u0441\u0435\u0440\u0438\u0430\u043b\u0430'],
            ['seas', false, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u043a\u043e\u043b\u0438\u0447\u0435\u0441\u0442\u0432\u043e \u0441\u0435\u0437\u043e\u043d\u043e\u0432'],
            ['eps', false, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u043a\u043e\u043b\u0438\u0447\u0435\u0441\u0442\u0432\u043e \u044d\u043f\u0438\u0437\u043e\u0434\u043e\u0432'],
            ['year_ogr', true, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0432\u043e\u0437\u0440\u0430\u0441\u0442\u043d\u043e\u0435 \u043e\u0433\u0440\u0430\u043d\u0438\u0447\u0435\u043d\u0438\u0435'],
            ['vremya', true, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0432\u0440\u0435\u043c\u044f \u0444\u0438\u043b\u044c\u043c\u0430'],
            ['ganr', true, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0436\u0430\u043d\u0440 \u0444\u0438\u043b\u044c\u043c\u0430'],
            ['rat', true, '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0440\u0435\u0439\u0442\u0438\u043d\u0433 \u0444\u0438\u043b\u044c\u043c\u0430'],
            ['interface_slideshow', false, '\u0421\u043b\u0430\u0439\u0434\u0448\u043e\u0443 \u0444\u043e\u043d\u043e\u0432\u044b\u0445 \u043f\u043e\u0441\u0442\u0435\u0440\u043e\u0432']
        ];
        opts.forEach(function (o) {
            Lampa.SettingsApi.addParam({ component: 'style_interface', param: { name: o[0], type: 'trigger', default: o[1] }, field: { name: o[2] } });
        });

        if (!Lampa.Storage.get('int_plug', 'false')) {
            Lampa.Storage.set('int_plug', 'true');
            opts.forEach(function (o) { Lampa.Storage.set(o[0], String(o[1])); });
        }
    }

    if (window.appready) startStylishInterface();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') startStylishInterface(); });
})();

