// Experiments page: the cat on "todo" wakes up, the book on "sort books"
// opens, and the lines on "reading club" and "sketchnotes" turn into "W.I.P."
// while the button (sprite included, since it sits inside the link) is
// hovered or focused with the keyboard, and go back when the pointer leaves.
//
// Each sprite has three stacked frames: 0 = resting, 1 = in between,
// 2 = awake / open / W.I.P. We step one frame at a time so it always passes through
// the in-between drawing, and can turn around halfway if the pointer leaves.
(function () {
  var STEP_MS = 120;

  document.querySelectorAll('.experiment-links .sprite').forEach(function (sprite) {
    var link = sprite.closest('a');
    var frames = sprite.querySelectorAll('.frame');
    var current = 0;
    var timer = null;

    function show(i) {
      frames.forEach(function (f, n) { f.classList.toggle('is-showing', n === i); });
    }

    function goTo(target) {
      clearTimeout(timer);
      if (current === target) return;
      current += target > current ? 1 : -1;
      show(current);
      if (current !== target) {
        timer = setTimeout(function () { goTo(target); }, STEP_MS);
      }
    }

    var wake = function () { goTo(frames.length - 1); };
    var rest = function () { goTo(0); };

    link.addEventListener('mouseenter', wake);
    link.addEventListener('mouseleave', rest);
    link.addEventListener('focus', wake);
    link.addEventListener('blur', rest);
  });
})();
