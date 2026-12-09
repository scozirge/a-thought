mergeInto(LibraryManager.library, {
  LensDisplay: function(ptr) {
    var model = JSON.parse(UTF8ToString(ptr));
    window.lensModel = model;
    if (window.renderLens) window.renderLens(model);
  },
  LensStore: function(key, ptr) {
    window.lensStorage.save(UTF8ToString(key), UTF8ToString(ptr));
  },
  LensForget: function(key, keepCopy) {
    window.lensStorage.forget(UTF8ToString(key), keepCopy !== 0);
  }
});
