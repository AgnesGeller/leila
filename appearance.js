// A mentett megjelenés még az első kirajzolás előtt érvényesül.
try {
  const saved = JSON.parse(localStorage.getItem('leila.v1') || 'null');
  const theme = saved?.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.bsTheme = theme;
} catch { /* A mentési hibát az alkalmazás érthető üzenettel kezeli. */ }
