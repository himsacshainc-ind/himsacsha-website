/* ============================================
   HIMSACSHA VENTURES — SHARED JAVASCRIPT
   Used across all website versions
   ============================================ */

// Scroll Progress Bar
(function() {
  var progress = document.getElementById('scrollProgress');
  if (!progress) return;
  window.addEventListener('scroll', function() {
    var scrollTop = window.scrollY;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    var progress = (scrollTop / docHeight);
    progress.style.transform = 'scaleX(' + progress + ')';
  });
})();

// Mobile Navigation Toggle
function toggleMobileNav() {
  var nav = document.getElementById('mobileNav');
  if (nav) nav.classList.toggle('active');
}

// Scroll Reveal Animation
(function() {
  var reveals = document.querySelectorAll('.reveal, .reveal-left, .reveal-right');
  var observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
  reveals.forEach(function(el) { observer.observe(el); });
})();

// Counter Animation
(function() {
  var counters = document.querySelectorAll('.counter-num, .num[data-target]');
  counters.forEach(function(counter) {
    var target = parseInt(counter.getAttribute('data-target')) || parseInt(counter.textContent);
    var suffix = counter.getAttribute('data-suffix') || '';
    var duration = 2000;
    var step = target / (duration / 16);
    var current = 0;
    var observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          var update = function() {
            current += step;
            if (current < target) {
              counter.textContent = Math.floor(current) + suffix;
              requestAnimationFrame(update);
            } else {
              counter.textContent = target + suffix;
            }
          };
          update();
          observer.unobserve(counter);
        }
      });
    }, { threshold: 0.5 });
    observer.observe(counter);
  });
})();

// Navbar Scroll Effect
(function() {
  var header = document.querySelector('header');
  if (header) {
    window.addEventListener('scroll', function() {
      header.classList.toggle('scrolled', window.scrollY > 50);
    });
  }
})();

// FAQ Accordion
function toggleFaq(button) {
  var answer = button.nextElementSibling;
  var icon = button.querySelector('.faq-icon');
  if (answer && icon) {
    answer.classList.toggle('open');
    icon.classList.toggle('open');
  }
}

// Smooth Scroll for Anchor Links
document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
  anchor.addEventListener('click', function(e) {
    e.preventDefault();
    var target = document.querySelector(this.getAttribute('href'));
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// Solar ROI Calculator
function calcSolar() {
  var capEl = document.getElementById('capacity');
  var billEl = document.getElementById('monthlyBill');
  if (!capEl || !billEl) return;
  var capacity = parseFloat(capEl.value) || 100;
  var bill = parseFloat(billEl.value) || 50000;
  var rate = 8.5;
  var sunHours = 5.0;
  var annualGen = Math.round(capacity * sunHours * 365 * 0.75);
  var annualSav = Math.round(annualGen * rate);
  var systemCost = capacity * 45000;
  var payback = (systemCost / annualSav).toFixed(1);
  var co2 = Math.round(annualGen * 0.82 / 1000);
  var els = ['annualSavings', 'totalSavings', 'payback', 'co2', 'generation'];
  var vals = ['₹' + (annualSav/100000).toFixed(2) + ' Lakh', '₹' + ((annualSav*25)/10000000).toFixed(2) + ' Cr', payback + ' years', '~' + co2 + ' tonnes', (annualGen/1000).toFixed(1) + ' MWh'];
  els.forEach(function(id, i) { var e = document.getElementById(id); if (e) e.textContent = vals[i]; });
}

function updateCapLabel() {
  var s = document.getElementById('capacity');
  var l = document.getElementById('capacityLabel');
  if (s && l) l.textContent = s.value + ' kW';
}
