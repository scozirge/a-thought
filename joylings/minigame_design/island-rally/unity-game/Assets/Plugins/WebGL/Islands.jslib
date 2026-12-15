mergeInto(LibraryManager.library, {
    IslandRatio: function() {
        var canvas = Module.canvas;
        return canvas.clientWidth ? canvas.width / canvas.clientWidth : 1;
    },
    IslandView: function(json) { window.drawControls(JSON.parse(UTF8ToString(json))); }
});
