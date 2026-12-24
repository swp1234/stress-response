// i18n IIFE - wrapped in try-catch to prevent loader freeze
try {
(function() {
    'use strict';

    var SUPPORTED = ['ko', 'en', 'ja', 'zh', 'es', 'pt', 'id', 'tr', 'de', 'fr', 'hi', 'ru'];
    var LOCALE_VERSION = '20261225a';

    function I18n() {
        this.translations = {};
        this.supportedLanguages = SUPPORTED;
        this.currentLang = this.detectLanguage();
        this.requested = this.currentLang;
        this.inFlight = {};
    }

    I18n.prototype.detectLanguage = function() {
        try {
            var params = new URLSearchParams(window.location.search || '');
            var urlLang = params.get('lang');
            if (urlLang && SUPPORTED.indexOf(urlLang) !== -1) return urlLang;
        } catch (e) {}
        var saved = localStorage.getItem('preferredLanguage') || localStorage.getItem('app_language');
        if (saved && SUPPORTED.indexOf(saved) !== -1) return saved;
        var browser = (navigator.language || '').split('-')[0].toLowerCase();
        if (SUPPORTED.indexOf(browser) !== -1) return browser;
        return 'ko';
    };

    I18n.prototype.loadTranslations = function(lang) {
        var self = this;
        if (self.translations[lang]) return Promise.resolve(self.translations[lang]);
        if (self.inFlight[lang]) return self.inFlight[lang];
        self.inFlight[lang] = fetch('js/locales/' + lang + '.json?v=' + LOCALE_VERSION)
            .then(function(res) {
                if (!res.ok) throw new Error('Failed: ' + lang);
                return res.json();
            })
            .then(function(data) {
                self.translations[lang] = data;
                return data;
            })
            .catch(function(e) {
                console.error('i18n load error:', e);
                return null;
            })
            .then(function(data) {
                delete self.inFlight[lang];
                return data;
            });
        return self.inFlight[lang];
    };

    // The language changes only once its text is here, and the last request wins.
    I18n.prototype.apply = function(lang) {
        var self = this;
        self.requested = lang;
        return self.loadTranslations(lang).then(function(data) {
            if (self.requested !== lang) return false;
            if (!data) return false;
            self.currentLang = lang;
            self.updateUI();
            self.updateLangButtons();
            return true;
        });
    };

    I18n.prototype.t = function(key) {
        var keys = key.split('.');
        var val = this.translations[this.currentLang];
        if (!val) return key;
        for (var i = 0; i < keys.length; i++) {
            if (val && typeof val === 'object' && keys[i] in val) {
                val = val[keys[i]];
            } else {
                return key;
            }
        }
        return val || key;
    };

    I18n.prototype.setLanguage = function(lang) {
        if (SUPPORTED.indexOf(lang) === -1) return Promise.resolve();
        return this.apply(lang).then(function(applied) {
            if (!applied) return;
            try {
                localStorage.setItem('preferredLanguage', lang);
                localStorage.setItem('app_language', lang);
            } catch (e) {}
        });
    };

    I18n.prototype.updateUI = function() {
        var self = this;
        document.documentElement.lang = this.currentLang;
        document.querySelectorAll('[data-i18n]').forEach(function(el) {
            var key = el.getAttribute('data-i18n');
            var text = self.t(key);
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                if (el.placeholder !== undefined) el.placeholder = text;
            } else if (el.tagName === 'META') {
                el.setAttribute('content', text);
            } else {
                el.textContent = text;
            }
        });
    };

    I18n.prototype.updateLangButtons = function() {
        var lang = this.currentLang;
        document.querySelectorAll('.lang-option').forEach(function(btn) {
            var isActive = btn.getAttribute('data-lang') === lang;
            if (isActive) btn.classList.add('active');
            else btn.classList.remove('active');
        });
    };

    I18n.prototype.getCurrentLanguage = function() { return this.currentLang; };

    I18n.prototype.init = function() {
        var self = this;
        return this.apply(this.currentLang).then(function(applied) {
            if (!applied && !self.translations[self.currentLang]) return self.apply('ko');
        });
    };

    window.i18n = new I18n();
})();
} catch (e) {
    console.error('i18n IIFE error:', e);
}
