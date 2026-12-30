/* Aguatudo — formulário de interesse (página inicial e /gs1)
   WhatsApp + primeiro nome + perfil + consentimento. Um envio só, pelo Formspree.
   Proteção contra robôs sem atrito: campo-armadilha oculto (_gotcha), trava de tempo
   e a verificação invisível da Cloudflare (Turnstile), conferida no servidor da lista. */
(function () {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const status  = document.getElementById('form-status');
  const sucesso = document.getElementById('passo3');
  const tel     = document.getElementById('whatsapp');
  const nome    = document.getElementById('nome');
  const aceite  = document.getElementById('aceite');
  const origem  = document.getElementById('origem');
  const telE164 = document.getElementById('whatsapp_e164');

  /* origem: ?origem=gs1, ?origem=instagram… (cai para utm_source; senão, o padrão da página) */
  const qs = new URLSearchParams(location.search);
  const limpa = v => (v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  const origemFinal = limpa(qs.get('origem')) || limpa(qs.get('utm_source')) ||
                      (origem && origem.value) || 'site';
  if (origem) origem.value = origemFinal;

  /* WhatsApp: aceita com ou sem +55 e formata como (DD) 9XXXX-XXXX */
  function digitosBR(v) {
    let d = (v || '').replace(/\D/g, '');
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
    if (d.length > 11 && d.startsWith('0')) d = d.replace(/^0+/, '');
    return d.slice(0, 11);
  }
  function mascara(d) {
    if (!d) return '';
    if (d.length <= 2) return '(' + d;
    const ddd = d.slice(0, 2), r = d.slice(2);
    if (r.length <= 4) return `(${ddd}) ${r}`;
    if (d.length <= 10) return `(${ddd}) ${r.slice(0, 4)}-${r.slice(4)}`;
    return `(${ddd}) ${r.slice(0, 5)}-${r.slice(5)}`;
  }
  if (tel) tel.addEventListener('input', () => { tel.value = mascara(digitosBR(tel.value)); });

  /* Trava de tempo: robôs preenchem e enviam quase instantaneamente */
  const tCarga = Date.now();
  let tPrimeiroToque = null;
  form.addEventListener('input', () => { if (tPrimeiroToque === null) tPrimeiroToque = Date.now(); });

  let enviando = false;
  /* Cada verificação vale para um envio só: depois de um erro, pede outra */
  function novaVerificacao() {
    try { if (window.turnstile) window.turnstile.reset(); } catch (e) { /* segue */ }
  }
  function aviso(txt, campo) {
    status.textContent = txt; status.style.color = '#c25400';
    if (campo) campo.focus();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (enviando) return;

    const d = digitosBR(tel.value);
    if (d.length < 10 || Number(d.slice(0, 2)) < 11) {
      aviso('Confira o WhatsApp: DDD + número, ex. (19) 99530-9944.', tel); return;
    }
    if (!nome.value.trim()) { aviso('Como podemos te chamar?', nome); return; }
    if (!aceite.checked) { aviso('Marque o aceite para receber o aviso pelo WhatsApp.', aceite); return; }

    const agora = Date.now();
    if (agora - tCarga < 3000 || tPrimeiroToque === null || agora - tPrimeiroToque < 1500) {
      aviso('Aguarde um instante e tente novamente.'); return;
    }

    /* Turnstile: espera a verificação terminar (normalmente é instantânea e invisível) */
    const tk = form.querySelector('[name="cf-turnstile-response"]');
    if (window.turnstile && !(tk && tk.value)) {
      aviso('Só um instante: estamos confirmando que você não é um robô. Tente de novo em alguns segundos.'); return;
    }

    if (telE164) telE164.value = '+55' + d;
    const perfil = (form.querySelector('input[name="perfil"]:checked') || {}).value || 'não informado';

    enviando = true;
    status.textContent = 'Enviando…'; status.style.color = '#3f6270';
    try {
      const res = await fetch(form.action, {
        method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' }
      });
      if (res.ok) {
        if (typeof gtag === 'function') {
          gtag('event', 'generate_lead', { event_label: 'waitlist', origem: origemFinal, perfil: perfil });
        }
        const ped = (document.getElementById('pedido') || {}).value;
        const wa = sucesso.querySelector('.wa-confirma');
        if (ped && wa) wa.href = 'https://wa.me/5519995309944?text=' +
          encodeURIComponent('Oi! Acabei de pedir meu Aguatudo. Pedido: ' + ped);
        form.hidden = true;
        sucesso.hidden = false;
        sucesso.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        const r = await res.json().catch(() => ({}));
        if (r.erro === 'verificacao') {
          aviso('Não conseguimos confirmar que você não é um robô. Tente de novo ou chame no WhatsApp (19) 99530-9944.');
        } else {
          aviso('Houve um problema ao enviar. Tente novamente.');
        }
        novaVerificacao(); enviando = false;
      }
    } catch {
      aviso('Erro de conexão. Verifique sua internet.'); novaVerificacao(); enviando = false;
    }
  });
})();
