// Himsacsha — Dashboard: Live Data + Charts (Chart.js)
(function() {
  // Dashboard cards
  const genEl = document.getElementById('gen-today');
  const capEl = document.getElementById('cap-factor');
  const co2El = document.getElementById('co2-today');
  const revEl = document.getElementById('rev-mtd');

  function updateDashboard() {
    if (!genEl || !capEl || !co2El || !revEl) return;
    const gen = (142.8 + (Math.random() - 0.5) * 12).toFixed(1);
    const cap = (24.3 + (Math.random() - 0.5) * 2.2).toFixed(1);
    const co2 = Math.round(117 + (Math.random() - 0.5) * 20);
    const rev = (4.2 + (Math.random() - 0.5) * 0.8).toFixed(1);
    genEl.textContent = gen + ' MWh';
    capEl.textContent = cap + '%';
    co2El.textContent = co2 + ' tonnes';
    revEl.textContent = '₹' + rev + ' Cr';
  }
  updateDashboard();
  setInterval(updateDashboard, 3500);

  // Charts
  function initCharts() {
    const ctx1 = document.getElementById('genChart');
    const ctx2 = document.getElementById('mixChart');
    if (!ctx1 || !ctx2 || typeof Chart === 'undefined') return;

    new Chart(ctx1, {
      type: 'line',
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [{
          label: 'Generation (MWh)',
          data: [128, 135, 142, 138, 150, 145, 142],
          borderColor: '#FFC72C',
          backgroundColor: 'rgba(255,199,44,0.08)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#FFC72C',
          pointBorderColor: '#0B1523',
          pointBorderWidth: 1.5,
          pointRadius: 4,
          borderWidth: 2.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0B1523', titleColor: '#fff', bodyColor: '#FFC72C', borderColor: 'rgba(255,199,44,0.3)', borderWidth: 1 } },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false }, ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 10 } } },
          y: { grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false }, ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 10 } }, beginAtZero: false }
        }
      }
    });

    new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels: ['Solar', 'Wind', 'Hybrid'],
        datasets: [{
          data: [55, 30, 15],
          backgroundColor: ['#FFC72C', '#E63946', '#1d7a6e'],
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout: '75%',
        plugins: {
          legend: { position: 'bottom', labels: { color: 'rgba(255,255,255,0.6)', font: { size: 10 }, padding: 12 } }
        }
      }
    });
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initCharts();
  } else {
    document.addEventListener('DOMContentLoaded', initCharts);
  }
})();
