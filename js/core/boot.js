(function () {
  var racine = document.documentElement;
  racine.classList.add("js");
  window.setTimeout(function () {
    var loader = document.getElementById("loader");
    if (loader) {
      loader.classList.add("est-fini");
    }
  }, 8000);
})();
