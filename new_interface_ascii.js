(function () {
    'use strict';

    if (typeof Lampa === 'undefined') return;

    if (window.plugin_new_interface_logo_ready) return;
    window.plugin_new_interface_logo_ready = true;

    Lampa.Lang.add({
        new_interface_name: {
            en: 'New interface',
            uk: '\u041d\u043e\u0432\u0438\u0439 \u0456\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441',
            ru: '\u041d\u043e\u0432\u044b\u0439 \u0438\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441'
        },
        new_interface_desc: {
            en: 'Enable enhanced viewing interface with background and detailed information',
            uk: '\u0423\u0432\u0456\u043c\u043a\u043d\u0435\u043d\u043d\u044f \u0440\u043e\u0437\u0448\u0438\u0440\u0435\u043d\u043e\u0433\u043e \u0456\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0443 \u0437 \u0444\u043e\u043d\u043e\u043c \u0442\u0430 \u0434\u0435\u0442\u0430\u043b\u044c\u043d\u043e\u044e \u0456\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0456\u0454\u044e',
            ru: '\u0412\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u0435 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043d\u043d\u043e\u0433\u043e \u0438\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0430 \u0441 \u0444\u043e\u043d\u043e\u043c \u0438 \u043f\u043e\u0434\u0440\u043e\u0431\u043d\u044b\u043c \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435\u043c'
        },
        logo_name: {
            en: 'Logos instead of titles',
            uk: '\u041b\u043e\u0433\u043e\u0442\u0438\u043f\u0438 \u0437\u0430\u043c\u0456\u0441\u0442\u044c \u043d\u0430\u0437\u0432',
            ru: '\u041b\u043e\u0433\u043e\u0442\u0438\u043f\u044b \u0432\u043c\u0435\u0441\u0442\u043e \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u0439'
        },
        logo_desc: {
            en: 'Show movie/series logos instead of text titles',
            uk: '\u041f\u043e\u043a\u0430\u0437\u0443\u0454 \u043b\u043e\u0433\u043e\u0442\u0438\u043f\u0438 \u0444\u0456\u043b\u044c\u043c\u0456\u0432/\u0441\u0435\u0440\u0456\u0430\u043b\u0456\u0432 \u0437\u0430\u043c\u0456\u0441\u0442\u044c \u0442\u0435\u043a\u0441\u0442\u043e\u0432\u0438\u0445 \u043d\u0430\u0437\u0432',
            ru: '\u041f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0433\u0440\u0430\u0444\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u043b\u043e\u0433\u043e\u0442\u0438\u043f\u044b \u0444\u0438\u043b\u044c\u043c\u043e\u0432 \u0438 \u0441\u0435\u0440\u0438\u0430\u043b\u043e\u0432 \u0432\u043c\u0435\u0441\u0442\u043e \u0442\u0435\u043a\u0441\u0442\u0430'
        },
        logo_opt_on: {
            en: 'Enable',
            uk: '\u0423\u0432\u0456\u043c\u043a\u043d\u0443\u0442\u0438',
            ru: '\u0412\u043a\u043b\u044e\u0447\u0438\u0442\u044c'
        },
        logo_opt_off: {
            en: 'Disable',
            uk: '\u0412\u0438\u043c\u043a\u043d\u0443\u0442\u0438',
            ru: '\u0412\u044b\u043a\u043b\u044e\u0447\u0438\u0442\u044c'
        }
    });

    Lampa.SettingsApi.addParam({
        component: 'interface',
        param: {
            name: 'new_interface',
            type: 'trigger',
            default: true
        },
        field: {
            name: Lampa.Lang.translate('new_interface_name'),
            description: Lampa.Lang.translate('new_interface_desc')
        }
    });

    Lampa.SettingsApi.addParam({
        component: 'interface',
        param: {
            name: 'logo_glav',
            type: 'select',
            values: {
                1: Lampa.Lang.translate('logo_opt_off'),
                0: Lampa.Lang.translate('logo_opt_on')
            },
            default: '0'
        },
        field: {
            name: Lampa.Lang.translate('logo_name'),
            description: Lampa.Lang.translate('logo_desc')
        }
    });

    function startNewInterface() {
        if (!Lampa.Maker || !Lampa.Maker.map || !Lampa.Utils) return;

        addStyles();
        applyGlobalCardFix();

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

    function applyGlobalCardFix() {
        var styleId = 'new_interface_global_card_fix';
        if (document.getElementById(styleId)) return;

        var style = document.createElement('style');
        style.id = styleId;
        style.textContent = [
            '.new-interface .card:not(.card--wide):not(.card--small):not(.card--more) { width: 18.3em !important; }',
            '.new-interface .card:not(.card--wide):not(.card--small):not(.card--more) .card__view { padding-bottom: 56% !important; }',
            '.new-interface .card--collection:not(.card--wide) { width: 34.3em !important; }',
            '.new-interface .card--collection:not(.card--wide) .card__view { padding-bottom: 56% !important; }',
            '.new-interface .card:not(.card--wide):not(.card--small) { position: relative; }',
            '.new-interface .card:not(.card--wide):not(.card--small)::after { content: ""; position: absolute; top: 0; left: 0; right: 0; bottom: 0; pointer-events: none; border-radius: 0.6em; box-shadow: 0 0.3em 0.6em rgba(0, 0, 0, 0.3); }'
        ].join('\n');
        document.head.appendChild(style);
    }

    function shouldUseNewInterface(object) {
        if (!object) return false;
        if (!(object.source === 'tmdb' || object.source === 'cub')) return false;
        var enabled = Lampa.Storage.get('new_interface', true);
        if (enabled === false || enabled === 'false') return false;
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

        var background = document.createElement('img');
        background.className = 'full-start__background';

        var state = {
            main: main,
            info: info,
            background: background,
            infoElement: null,
            backgroundTimer: null,
            backgroundLast: '',
            attached: false,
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
                var self = this;
                var path = data && data.backdrop_path ? Lampa.Api.img(data.backdrop_path, 'w1280') : '';

                if (!path || path === this.backgroundLast) return;

                clearTimeout(this.backgroundTimer);

                this.backgroundTimer = setTimeout(function () {
                    background.classList.remove('loaded');

                    background.onload = function () { background.classList.add('loaded'); };
                    background.onerror = function () { background.classList.remove('loaded'); };

                    self.backgroundLast = path;

                    setTimeout(function () {
                        background.src = self.backgroundLast;
                    }, 200);
                }, 400);
            },
            reset: function () {
                info.empty();
            },
            destroy: function () {
                clearTimeout(this.backgroundTimer);
                info.destroy();

                var container = main.render(true);
                if (container) container.classList.remove('new-interface');

                if (this.infoElement && this.infoElement.parentNode) {
                    this.infoElement.parentNode.removeChild(this.infoElement);
                }

                if (background && background.parentNode) {
                    background.parentNode.removeChild(background);
                }

                this.attached = false;
            }
        };

        return state;
    }

    function prepareLineData(element) {
        if (!element) return;
        if (Array.isArray(element.results)) {
            Lampa.Utils.extendItemsParams(element.results, {
                style: {
                    name: 'wide'
                }
            });
        }
    }

    function updateCardTitle(card) {
        if (!card || typeof card.render !== 'function') return;

        var element = card.render(true);
        if (!element) return;

        if (!element.isConnected) {
            clearTimeout(card.__newInterfaceLabelTimer);
            card.__newInterfaceLabelTimer = setTimeout(function () { updateCardTitle(card); }, 50);
            return;
        }

        clearTimeout(card.__newInterfaceLabelTimer);

        if (!element.classList.contains('card--wide') && !element.classList.contains('card--small')) {
            element.classList.add('card--wide');
        }

        var text = (card.data && (card.data.title || card.data.name || card.data.original_title || card.data.original_name))
            ? (card.data.title || card.data.name || card.data.original_title || card.data.original_name).trim()
            : '';

        var seek = element.querySelector('.new-interface-card-title');

        if (!text) {
            if (seek && seek.parentNode) seek.parentNode.removeChild(seek);
            card.__newInterfaceLabel = null;
            return;
        }

        var label = seek || card.__newInterfaceLabel;

        if (!label) {
            label = document.createElement('div');
            label.className = 'new-interface-card-title';
        }

        label.textContent = text;

        if (!label.parentNode || label.parentNode !== element) {
            if (label.parentNode) label.parentNode.removeChild(label);
            element.appendChild(label);
        }

        card.__newInterfaceLabel = label;
    }

    function decorateCard(state, card) {
        if (!card || card.__newInterfaceCard || typeof card.use !== 'function' || !card.data) return;

        card.__newInterfaceCard = true;

        card.params = card.params || {};
        card.params.style = card.params.style || {};

        if (!card.params.style.name) card.params.style.name = 'wide';

        card.use({
            onFocus: function () {
                state.update(card.data);
            },
            onHover: function () {
                state.update(card.data);
            },
            onTouch: function () {
                state.update(card.data);
            },
            onVisible: function () {
                updateCardTitle(card);
            },
            onUpdate: function () {
                updateCardTitle(card);
            },
            onDestroy: function () {
                clearTimeout(card.__newInterfaceLabelTimer);
                if (card.__newInterfaceLabel && card.__newInterfaceLabel.parentNode) {
                    card.__newInterfaceLabel.parentNode.removeChild(card.__newInterfaceLabel);
                }
                card.__newInterfaceLabel = null;
                delete card.__newInterfaceCard;
            }
        });

        updateCardTitle(card);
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

    function attachLineHandlers(main, line, element) {
        if (line.__newInterfaceLine) return;
        line.__newInterfaceLine = true;

        var state = ensureState(main);
        var applyToCard = function (card) { decorateCard(state, card); };

        line.use({
            onInstance: function (card) {
                applyToCard(card);
            },
            onActive: function (card, itemData) {
                var current = getCardData(card, itemData);
                if (current) state.update(current);
            },
            onToggle: function () {
                setTimeout(function () {
                    var domData = getFocusedCardData(line);
                    if (domData) state.update(domData);
                }, 32);
            },
            onMore: function () {
                state.reset();
            },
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

        var css = [
            '.new-interface { position: relative; }',
            '.new-interface .card.card--wide { width: 18.3em; }',
            '.new-interface-info { position: relative; padding: 1.5em; height: 24em; }',
            '.new-interface-info__body { width: 80%; padding-top: 1.1em; }',
            '.new-interface-info__head { color: rgba(255, 255, 255, 0.6); margin-bottom: 1em; font-size: 1.3em; min-height: 1em; }',
            '.new-interface-info__head span { color: #fff; }',
            '.new-interface-info__title { font-size: 4em; font-weight: 600; margin-bottom: 0.3em; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; margin-left: -0.03em; line-height: 1.3; }',
            '.new-interface-info__title img { max-height: 125px; margin-top: 5px; }',
            '.new-interface-info__details { margin-bottom: 1.6em; display: flex; align-items: center; flex-wrap: wrap; min-height: 1.9em; font-size: 1.1em; }',
            '.new-interface-info__split { margin: 0 1em; font-size: 0.7em; }',
            '.new-interface-info__description { font-size: 1.2em; font-weight: 300; line-height: 1.5; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; width: 70%; }',
            '.new-interface .card-more__box { padding-bottom: 95%; }',
            '.new-interface .full-start__background { height: 108%; top: -6em; }',
            '.new-interface .full-start__rate { font-size: 1.3em; margin-right: 0; }',
            '.new-interface .card__promo { display: none; }',
            '.new-interface .card.card--wide + .card-more .card-more__box { padding-bottom: 95%; }',
            '.new-interface .card.card--wide .card-watched { display: none !important; }',
            '.new-interface-card-title { margin-top: 0.6em; font-size: 1.05em; font-weight: 500; color: #fff; display: block; text-align: left; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }',
            'body.light--version .new-interface-card-title { color: #111; }',
            'body.light--version .new-interface-info__body { width: 69%; padding-top: 1.5em; }',
            'body.light--version .new-interface-info { height: 25.3em; }',
            'body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.focus .card__view { animation: animation-card-focus 0.2s; }',
            'body.advanced--animation:not(.no--animation) .new-interface .card.card--wide.animate-trigger-enter .card__view { animation: animation-trigger-enter 0.2s forwards; }'
        ].join('\n');

        Lampa.Template.add('new_interface_logo_styles', '<style>' + css + '</style>');
        $('body').append(Lampa.Template.get('new_interface_logo_styles', {}, true));
    }

    function InterfaceInfo() {
        this.html = null;
        this.timer = null;
        var NetClass = Lampa.Request || Lampa.Reguest;
        this.network = new NetClass();
        this.loadedLogos = {};
        this.loadedDetails = {};
        this.currentUrl = null;
        this.currentLogoUrl = null;
    }

    InterfaceInfo.prototype.create = function () {
        if (this.html) return;

        this.html = $('<div class="new-interface-info">' +
            '<div class="new-interface-info__body">' +
                '<div class="new-interface-info__head"></div>' +
                '<div class="new-interface-info__title"></div>' +
                '<div class="new-interface-info__details"></div>' +
                '<div class="new-interface-info__description"></div>' +
            '</div>' +
        '</div>');
    };

    InterfaceInfo.prototype.render = function (js) {
        if (!this.html) this.create();
        return js ? this.html[0] : this.html;
    };

    InterfaceInfo.prototype.update = function (data) {
        if (!data) return;
        if (!this.html) this.create();

        this.html.find('.new-interface-info__head,.new-interface-info__details').text('---');
        this.updateTitle(data);
        this.html.find('.new-interface-info__description').text(data.overview || Lampa.Lang.translate('full_notext'));

        this.loadDetails(data);
    };

    InterfaceInfo.prototype.updateTitle = function (data) {
        var titleElement = this.html.find('.new-interface-info__title');
        var logoSetting = String(Lampa.Storage.get('logo_glav', '0'));

        if (logoSetting !== '1') {
            titleElement.text(data.title || data.name || '');
            this.loadLogo(data);
        } else {
            titleElement.text(data.title || data.name || '');
            titleElement.find('img').remove();
        }
    };

    InterfaceInfo.prototype.loadLogo = function (data) {
        var self = this;
        if (!data || !data.id) return;

        var source = data.source || 'tmdb';
        if (source !== 'tmdb' && source !== 'cub') return;
        if (!Lampa.TMDB || typeof Lampa.TMDB.api !== 'function' || typeof Lampa.TMDB.key !== 'function') return;

        var type = data.media_type === 'tv' || data.name ? 'tv' : 'movie';
        var userLanguage = Lampa.Storage.get('language') || 'ru';
        var cacheKey = type + '_' + data.id + '_' + userLanguage;

        if (this.loadedLogos[cacheKey]) {
            this.displayLogo(data, this.loadedLogos[cacheKey]);
            return;
        }

        var currentLangUrl = Lampa.TMDB.api(type + '/' + data.id + '/images?api_key=' + Lampa.TMDB.key() + '&language=' + userLanguage);
        this.currentLogoUrl = currentLangUrl;

        $.get(currentLangUrl, function (currentLangData) {
            if (self.currentLogoUrl !== currentLangUrl) return;

            if (currentLangData && currentLangData.logos && currentLangData.logos.length > 0 && currentLangData.logos[0].file_path) {
                var logoPath = currentLangData.logos[0].file_path;
                self.loadedLogos[cacheKey] = logoPath;
                self.displayLogo(data, logoPath);
            } else {
                var englishUrl = Lampa.TMDB.api(type + '/' + data.id + '/images?api_key=' + Lampa.TMDB.key() + '&language=en');

                $.get(englishUrl, function (englishData) {
                    if (self.currentLogoUrl !== currentLangUrl) return;

                    if (englishData && englishData.logos && englishData.logos.length > 0 && englishData.logos[0].file_path) {
                        var logoPathEn = englishData.logos[0].file_path;
                        self.loadedLogos[cacheKey] = logoPathEn;
                        self.displayLogo(data, logoPathEn);
                    } else {
                        var originalUrl = Lampa.TMDB.api(type + '/' + data.id + '/images?api_key=' + Lampa.TMDB.key());

                        $.get(originalUrl, function (originalData) {
                            if (self.currentLogoUrl !== currentLangUrl) return;

                            if (originalData && originalData.logos && originalData.logos.length > 0 && originalData.logos[0].file_path) {
                                var logoPathOrig = originalData.logos[0].file_path;
                                self.loadedLogos[cacheKey] = logoPathOrig;
                                self.displayLogo(data, logoPathOrig);
                            }
                        });
                    }
                });
            }
        });
    };

    InterfaceInfo.prototype.displayLogo = function (data, logoPath) {
        if (!logoPath || !this.html) return;

        var titleElement = this.html.find('.new-interface-info__title');
        var logoUrl = Lampa.TMDB.image('/t/p/w300' + logoPath.replace('.svg', '.png'));

        var logoImg = $('<img>')
            .attr('src', logoUrl)
            .attr('alt', data.title || data.name || '')
            .css({
                'max-height': '125px',
                'margin-top': '5px',
                'display': 'block'
            })
            .on('error', function () {
                $(this).remove();
                titleElement.text(data.title || data.name || '');
            });

        titleElement.empty().append(logoImg);
    };

    InterfaceInfo.prototype.loadDetails = function (data) {
        var self = this;
        if (!data || !data.id) return;

        var source = data.source || 'tmdb';
        if (source !== 'tmdb' && source !== 'cub') return;
        if (!Lampa.TMDB || typeof Lampa.TMDB.api !== 'function' || typeof Lampa.TMDB.key !== 'function') return;

        var type = data.media_type === 'tv' || data.name ? 'tv' : 'movie';
        var language = Lampa.Storage.get('language') || 'ru';
        var url = Lampa.TMDB.api(type + '/' + data.id + '?api_key=' + Lampa.TMDB.key() + '&append_to_response=content_ratings,release_dates&language=' + language);

        this.currentUrl = url;

        if (this.loadedDetails[url]) {
            this.drawDetails(this.loadedDetails[url]);
            return;
        }

        clearTimeout(this.timer);

        this.timer = setTimeout(function () {
            self.network.clear();
            self.network.timeout(5000);
            self.network.silent(url, function (movie) {
                self.loadedDetails[url] = movie;
                if (self.currentUrl === url) self.drawDetails(movie);
            });
        }, 300);
    };

    InterfaceInfo.prototype.drawDetails = function (movie) {
        if (!movie || !this.html) return;

        var create = ((movie.release_date || movie.first_air_date || '0000') + '').slice(0, 4);
        var vote = parseFloat((movie.vote_average || 0) + '').toFixed(1);
        var head = [];
        var details = [];
        var sources = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb ? Lampa.Api.sources.tmdb : null;
        var countries = sources && typeof sources.parseCountries === 'function' ? sources.parseCountries(movie) : [];
        var pg = sources && typeof sources.parsePG === 'function' ? sources.parsePG(movie) : '';

        if (create !== '0000') head.push('<span>' + create + '</span>');
        if (countries && countries.length) head.push(countries.join(', '));

        if (vote > 0) {
            details.push('<div class="full-start__rate"><div>' + vote + '</div><div>TMDB</div></div>');
        }

        if (Array.isArray(movie.genres) && movie.genres.length) {
            details.push(movie.genres.map(function (item) {
                return Lampa.Utils.capitalizeFirstLetter(item.name);
            }).join(' | '));
        }

        if (movie.runtime) details.push(Lampa.Utils.secondsToTime(movie.runtime * 60, true));
        if (pg) details.push('<span class="full-start__pg" style="font-size: 0.9em;">' + pg + '</span>');

        this.html.find('.new-interface-info__head').empty().append(head.join(', '));
        this.html.find('.new-interface-info__details').html(details.join('<span class="new-interface-info__split">&#9679;</span>'));
    };

    InterfaceInfo.prototype.empty = function () {
        if (!this.html) return;
        this.html.find('.new-interface-info__head,.new-interface-info__details').text('---');
        this.html.find('.new-interface-info__title').empty();
    };

    InterfaceInfo.prototype.destroy = function () {
        clearTimeout(this.timer);
        this.network.clear();
        this.loadedLogos = {};
        this.loadedDetails = {};
        this.currentUrl = null;
        this.currentLogoUrl = null;

        if (this.html) {
            this.html.remove();
            this.html = null;
        }
    };

    function startLogosPlugin() {
        Lampa.Listener.follow('full', function (e) {
            if (e.type === 'complite' && String(Lampa.Storage.get('logo_glav', '0')) !== '1') {
                var data = e.data.movie;
                if (!data || !data.id) return;

                var type = data.name ? 'tv' : 'movie';
                var userLanguage = Lampa.Storage.get('language') || 'ru';
                var currentLangUrl = Lampa.TMDB.api(type + '/' + data.id + '/images?api_key=' + Lampa.TMDB.key() + '&language=' + userLanguage);

                $.get(currentLangUrl, function (currentLangData) {
                    if (currentLangData && currentLangData.logos && currentLangData.logos.length > 0 && currentLangData.logos[0].file_path) {
                        displayLogoInFullView(e, currentLangData.logos[0].file_path);
                    } else {
                        var englishUrl = Lampa.TMDB.api(type + '/' + data.id + '/images?api_key=' + Lampa.TMDB.key() + '&language=en');

                        $.get(englishUrl, function (englishData) {
                            if (englishData && englishData.logos && englishData.logos.length > 0 && englishData.logos[0].file_path) {
                                displayLogoInFullView(e, englishData.logos[0].file_path);
                            } else {
                                var originalUrl = Lampa.TMDB.api(type + '/' + data.id + '/images?api_key=' + Lampa.TMDB.key());

                                $.get(originalUrl, function (originalData) {
                                    if (originalData && originalData.logos && originalData.logos.length > 0 && originalData.logos[0].file_path) {
                                        displayLogoInFullView(e, originalData.logos[0].file_path);
                                    }
                                });
                            }
                        });
                    }
                });
            }
        });
    }

    function displayLogoInFullView(e, logoPath) {
        if (!logoPath || !e.object || !e.object.activity) return;
        var container = e.object.activity.render();
        var titleNode = container.find('.full-start-new__title, .full-start__title').first();
        if (titleNode.length) {
            var imgUrl = Lampa.TMDB.image('/t/p/w300' + logoPath.replace('.svg', '.png'));
            titleNode.html('<img style="margin-top:5px;max-height:125px;" src="' + imgUrl + '"/>');
        }
    }

    function initPlugin() {
        startNewInterface();
        startLogosPlugin();
    }

    if (window.appready) {
        initPlugin();
    } else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') initPlugin();
        });
    }

})();
