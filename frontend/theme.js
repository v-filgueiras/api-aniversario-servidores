// Aplica o tema antes da primeira pintura, para a página não piscar.
(function () {
  var tema
  try { tema = localStorage.getItem('sms-aniversarios-theme') } catch (e) { tema = null }
  if (tema !== 'light' && tema !== 'dark') {
    tema = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  document.documentElement.classList.toggle('dark', tema === 'dark')
})()
