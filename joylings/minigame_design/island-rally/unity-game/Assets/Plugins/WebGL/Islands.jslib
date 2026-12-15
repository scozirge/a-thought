mergeInto(LibraryManager.library, {
    IslandRatio: function() { return Math.min(2, window.devicePixelRatio || 1); },
    IslandView: function(json) { window.drawControls(JSON.parse(UTF8ToString(json))); }
});
