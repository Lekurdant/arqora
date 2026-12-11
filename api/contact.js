import nodemailer from 'nodemailer';
import { Buffer } from 'node:buffer';

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function buildTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.mail.ovh.net';
  const port = parseInt(process.env.SMTP_PORT || '465', 10);
  const secure = (process.env.SMTP_SECURE || 'true') === 'true';
  const user = process.env.SMTP_USER || 'team@arqova.fr';
  const pass = process.env.OVH_SMTP_PASS;
  if (!pass) throw new Error('Missing OVH_SMTP_PASS');
  return nodemailer.createTransport({ host, port, secure, auth: { user, pass }, tls: { rejectUnauthorized: false } });
}

function parseDataUrl(dataUrl) {
  const m = typeof dataUrl === 'string' && dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  const [, mime, b64] = m;
  const content = Buffer.from(b64, 'base64');
  return { mime, content };
}

// ---------- E-mail de confirmation : même direction que le site (papier, encre, surligneur vert) ----------
const TYPE_LABELS = {
  'Site Vitrine': 'Site vitrine', 'Application Web': 'Application web', 'Application Mobile': 'Application mobile',
  'E-commerce': 'E-commerce', 'Agent IA': 'Agent IA / Chatbot', 'Automatisation n8n': 'Automatisation n8n',
  'API / Integration': 'API / Intégration', 'Audit IA': 'Audit / Conseil IA'
};
const BUDGET_LABELS = { '1000+': '500 € – 2 500 €', '2500+': '2 500 € – 10 000 €', '10000+': '10 000 € – 20 000 €', '20000+': '20 000 € +' };
const YESNO_LABELS = { CDC: 'Oui', NoCDC: 'Non', YesDesign: 'Oui', NoDesign: 'Non' };

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function labels(list, map) {
  return (Array.isArray(list) ? list : []).map(v => esc(map[v] || v)).join(', ');
}

export function buildConfirmationText(a, fromEmail) {
  const name = [a.firstname, a.lastname].filter(Boolean).join(' ');
  return [
    `Bonjour${name ? ' ' + name : ''},`,
    '',
    'Nous avons bien reçu votre demande de projet et nous vous remercions de votre intérêt pour nos services.',
    'Notre équipe vous contactera dans les plus brefs délais (sous 24 h).',
    '',
    'Ce qui se passe ensuite :',
    '1. On vous répond sous 24 h.',
    '2. Appel découverte de 30 min, offert.',
    '3. Proposition chiffrée sous 48 h.',
    '',
    'Une précision à ajouter ? Répondez simplement à cet e-mail.',
    '',
    'Cordialement,',
    "L'équipe Arqova",
    fromEmail,
    'https://www.arqova.fr'
  ].join(String.fromCharCode(10));
}

export function buildConfirmationHtml(a, fromEmail) {
  const INK = '#0f1410', PAPER = '#edefe9', GREEN = '#00e07a', GREY = '#5d665f', RULE = '#c9cdc4';
  // Polices système uniquement : aucune ressource externe, donc rien à bloquer côté messagerie.
  const DISPLAY = "'Arial Narrow','Helvetica Neue',Helvetica,Arial,sans-serif";
  const BODY = "'Helvetica Neue',Helvetica,Arial,sans-serif";
  const MONO = "Menlo,Consolas,'Courier New',monospace";
  const mono = `font-family:${MONO};font-size:11px;line-height:16px;letter-spacing:0.6px;text-transform:uppercase;`;
  const name = esc([a.firstname, a.lastname].filter(Boolean).join(' '));

  const rows = [
    ['Projet', labels(a.type, TYPE_LABELS)],
    ['Cahier des charges', labels(a.cdc, YESNO_LABELS)],
    ['Logo, design, maquette', labels(a.design, YESNO_LABELS)],
    ['Budget', labels(a.budget, BUDGET_LABELS)]
  ].filter(r => r[1]).map(r => `
              <tr>
                <td style="padding:11px 12px 11px 0;border-bottom:1px solid ${RULE};${mono}color:${GREY};width:44%;vertical-align:top;">${r[0]}</td>
                <td style="padding:11px 0;border-bottom:1px solid ${RULE};font-family:${BODY};font-size:15px;line-height:21px;font-weight:600;color:${INK};vertical-align:top;">${r[1]}</td>
              </tr>`).join('');

  const steps = [
    ['01', 'On vous répond sous 24 h', 'Votre demande est lue par la personne qui codera le projet.'],
    ['02', 'Appel découverte, 30 min', 'Offert. On cadre vos objectifs et le périmètre.'],
    ['03', 'Proposition sous 48 h', 'Chiffrée, avec roadmap, jalons et livrables.']
  ].map(s => `
              <tr>
                <td style="padding:13px 0;border-bottom:1px solid ${RULE};${mono}color:#0a7a45;width:40px;vertical-align:top;">${s[0]}</td>
                <td style="padding:11px 0;border-bottom:1px solid ${RULE};font-family:${BODY};font-size:15px;line-height:21px;color:${GREY};vertical-align:top;"><strong style="color:${INK};font-weight:600;">${s[1]}</strong><br>${s[2]}</td>
              </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <title>Confirmation de votre demande - Arqova</title>
</head>
<body style="margin:0;padding:0;background:${PAPER};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAPER};">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border:1px solid ${INK};background:${PAPER};">
          <tr>
            <td style="background:#0c110e;padding:20px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td><a href="https://www.arqova.fr" style="text-decoration:none;font-family:${BODY};font-size:24px;line-height:28px;font-weight:600;letter-spacing:-0.5px;color:${PAPER};">arqova<span style="color:${GREEN};">.</span></a></td>
                  <td align="right" style="${mono}color:#a8ada6;">Demande reçue <span style="color:${GREEN};">&#9679;</span></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 28px 8px;">
              <div style="${mono}color:${GREY};">Fiche de cadrage · Accusé de réception</div>
              <h1 style="margin:14px 0 0;font-family:${DISPLAY};font-weight:700;font-size:40px;line-height:42px;letter-spacing:-1px;color:${INK};">Merci pour <span style="background:${GREEN};padding:0 6px;">votre confiance</span></h1>
              <p style="margin:24px 0 0;font-family:${BODY};font-size:17px;line-height:26px;color:${INK};">Bonjour${name ? ' ' + name : ''},</p>
              <p style="margin:12px 0 0;font-family:${BODY};font-size:17px;line-height:26px;color:${GREY};">Nous avons bien reçu votre demande de projet et nous vous remercions de votre intérêt pour nos services. <strong style="color:${INK};font-weight:600;">Notre équipe vous contactera dans les plus brefs délais (sous 24 h).</strong></p>
            </td>
          </tr>
          ${rows ? `<tr>
            <td style="padding:28px 28px 0;">
              <div style="${mono}color:${INK};padding-bottom:10px;border-bottom:1px solid ${INK};">Votre demande</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}
              </table>
            </td>
          </tr>` : ''}
          <tr>
            <td style="padding:32px 28px 0;">
              <div style="${mono}color:${INK};padding-bottom:10px;border-bottom:1px solid ${INK};">Ce qui se passe ensuite</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${steps}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 34px;">
              <p style="margin:0;font-family:${BODY};font-size:15px;line-height:22px;color:${GREY};">Une précision à ajouter ? Répondez simplement à cet e-mail.</p>
            </td>
          </tr>
          <tr>
            <td style="background:${GREEN};border-top:1px solid ${INK};padding:16px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family:${BODY};font-size:15px;line-height:21px;color:${INK};">Cordialement,<br><strong style="font-weight:600;">L'équipe Arqova</strong></td>
                  <td align="right" style="${mono}"><a href="mailto:${esc(fromEmail)}" style="color:${INK};text-decoration:underline;">${esc(fromEmail)}</a></td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <div style="padding:14px 0 0;${mono}color:#78817a;">Arqova · MACITE SAS · <a href="https://www.arqova.fr" style="color:#78817a;">arqova.fr</a></div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ---------- E-mail interne : la fiche du nouveau client ----------
function clientName(a) {
  const n = [a.firstname, a.lastname].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return n || a.email || 'sans nom';
}
function plain(list, map) {
  return (Array.isArray(list) ? list : []).map(v => map[v] || v).join(', ');
}

export function buildInternalText(a, attachments = []) {
  const NL = String.fromCharCode(10);
  return [
    `Nouveau client : ${clientName(a)}`,
    '',
    `E-mail : ${a.email || '-'}`,
    `Téléphone : ${a.phone || '-'}`,
    '',
    `Projet : ${plain(a.type, TYPE_LABELS) || '-'}`,
    `Budget : ${plain(a.budget, BUDGET_LABELS) || '-'}`,
    `Cahier des charges : ${plain(a.cdc, YESNO_LABELS) || '-'}`,
    `Logo, design, maquette : ${plain(a.design, YESNO_LABELS) || '-'}`,
    '',
    'Détails du projet :',
    a.projectDetails || '-',
    '',
    `Pièces jointes : ${attachments.length ? attachments.map(f => f.filename).join(', ') : 'aucune'}`
  ].join(NL);
}

export function buildInternalHtml(a, attachments = []) {
  const INK = '#0f1410', PAPER = '#edefe9', GREEN = '#00e07a', GREY = '#5d665f', RULE = '#c9cdc4';
  const DISPLAY = "'Arial Narrow','Helvetica Neue',Helvetica,Arial,sans-serif";
  const BODY = "'Helvetica Neue',Helvetica,Arial,sans-serif";
  const MONO = "Menlo,Consolas,'Courier New',monospace";
  const mono = `font-family:${MONO};font-size:11px;line-height:16px;letter-spacing:0.6px;text-transform:uppercase;`;
  const val = `font-family:${BODY};font-size:15px;line-height:21px;font-weight:600;color:${INK};vertical-align:top;`;
  const link = `color:${INK};text-decoration:underline;`;
  const none = `<span style="font-weight:400;color:${GREY};">Non renseigné</span>`;
  const tel = String(a.phone || '').replace(/[^+\d]/g, '');

  const row = (k, v) => `
              <tr>
                <td style="padding:11px 12px 11px 0;border-bottom:1px solid ${RULE};${mono}color:${GREY};width:38%;vertical-align:top;">${k}</td>
                <td style="padding:11px 0;border-bottom:1px solid ${RULE};${val}">${v || none}</td>
              </tr>`;
  const section = (title, rowsHtml) => `
          <tr>
            <td style="padding:28px 28px 0;">
              <div style="${mono}color:${INK};padding-bottom:10px;border-bottom:1px solid ${INK};">${title}</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rowsHtml}
              </table>
            </td>
          </tr>`;

  const contact = row('E-mail', a.email ? `<a href="mailto:${esc(a.email)}" style="${link}">${esc(a.email)}</a>` : '')
    + row('Téléphone', a.phone ? `<a href="tel:${esc(tel)}" style="${link}">${esc(a.phone)}</a>` : '');
  const project = row('Type de projet', labels(a.type, TYPE_LABELS))
    + row('Budget', labels(a.budget, BUDGET_LABELS))
    + row('Cahier des charges', labels(a.cdc, YESNO_LABELS))
    + row('Logo, design, maquette', labels(a.design, YESNO_LABELS))
    + row('Pièces jointes', attachments.length ? attachments.map(f => esc(f.filename)).join('<br>') : `<span style="font-weight:400;color:${GREY};">Aucune</span>`);
  const details = a.projectDetails
    ? `<div style="font-family:${BODY};font-size:16px;line-height:25px;color:${INK};white-space:pre-wrap;">${esc(a.projectDetails)}</div>`
    : `<div style="font-family:${BODY};font-size:15px;line-height:22px;color:${GREY};">Aucun détail donné.</div>`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <title>Nouveau client</title>
</head>
<body style="margin:0;padding:0;background:${PAPER};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAPER};">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border:1px solid ${INK};background:${PAPER};">
          <tr>
            <td style="background:#0c110e;padding:20px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family:${BODY};font-size:24px;line-height:28px;font-weight:600;letter-spacing:-0.5px;color:${PAPER};">arqova<span style="color:${GREEN};">.</span></td>
                  <td align="right" style="${mono}color:#a8ada6;">Formulaire projet <span style="color:${GREEN};">&#9679;</span></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:34px 28px 0;">
              <div style="${mono}color:${GREY};">Nouveau client</div>
              <h1 style="margin:12px 0 0;font-family:${DISPLAY};font-weight:700;font-size:40px;line-height:44px;letter-spacing:-1px;color:${INK};"><span style="background:${GREEN};padding:0 6px;">${esc(clientName(a))}</span></h1>
            </td>
          </tr>${section('Contact', contact)}${section('Projet', project)}
          <tr>
            <td style="padding:28px 28px 0;">
              <div style="${mono}color:${INK};padding-bottom:10px;border-bottom:1px solid ${INK};">Détails du projet</div>
              <div style="padding:14px 0 0;">${details}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 34px;">
              ${a.email ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="background:${INK};"><a href="mailto:${esc(a.email)}" style="display:inline-block;padding:15px 24px;font-family:${BODY};font-size:16px;font-weight:600;color:${PAPER};text-decoration:none;">Répondre au client &nbsp;&rarr;</a></td>
                </tr>
              </table>` : ''}
              <p style="margin:16px 0 0;font-family:${BODY};font-size:14px;line-height:20px;color:${GREY};">« Répondre » dans votre messagerie écrit aussi directement au client. À recontacter sous 24 h.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });
  try {
    const { answers, pdfs } = await readJsonBody(req);
    const a = answers || {};

    const transporter = buildTransporter();
    const toEmail = process.env.CONTACT_TO || 'team@arqova.fr';
    const fromEmail = process.env.CONTACT_FROM || 'team@arqova.fr';

    const attachments = Array.isArray(pdfs)
      ? pdfs.map((p, i) => {
          const parsed = parseDataUrl(p.dataUrl);
          if (!parsed) return null;
          const filename = p.filename || `fichier-${i + 1}.pdf`;
          return { filename, content: parsed.content, contentType: parsed.mime };
        }).filter(Boolean)
      : [];

    const mailOptions = {
      from: fromEmail,
      to: toEmail,
      replyTo: a.email || fromEmail,
      subject: `Nouveau client : ${clientName(a)}`,
      text: buildInternalText(a, attachments),
      html: buildInternalHtml(a, attachments),
      attachments
    };

    await transporter.sendMail(mailOptions);

    if (a.email) {
      await transporter.sendMail({
        from: `"Arqova" <${fromEmail}>`,
        to: a.email,
        replyTo: fromEmail,
        subject: 'Confirmation de votre demande - Arqova',
        text: buildConfirmationText(a, fromEmail),
        html: buildConfirmationHtml(a, fromEmail)
      });
    }

    return res.status(200).json({ ok: true });
  } catch (e) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[contact] error:', e);
      return res.status(500).json({ error: 'contact_failed', details: String(e && e.message || e) });
    }
    return res.status(500).json({ error: 'contact_failed' });
  }
}


