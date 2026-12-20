// Built-in public certificate designs seeded into the CertificateTemplate
// table (the design repository). Each design is visually unique and wired to
// the standard {{tokens}} from lib/cert-template.ts. Seeding is insert-only
// and idempotent by name — existing rows are never modified or deleted.

module.exports = [
  {
    name: 'Emerald Classic',
    scope: 'global',
    isPublished: true,
    html: `
<div class="ec-cert">
  <div class="ec-band"></div>
  <div class="ec-logos">{{organizationLogosHtml}}</div>
  <div class="ec-org">{{organization}}</div>
  <div class="ec-title">CERTIFICATE</div>
  <div class="ec-sub">OF ACHIEVEMENT</div>
  <div class="ec-rule"><span></span></div>
  <p class="ec-intro">This certificate is proudly presented to</p>
  <div class="ec-name">{{memberName}}</div>
  <p class="ec-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="ec-event"><span class="ectok">{{eventName}}</span><span class="ectok">{{post}}</span><span class="ectok">{{servicePeriod}}</span></p>
  <div class="ec-foot"><div class="ec-sigs">{{signatoriesHtml}}</div><div class="ec-qr">{{qrCode}}<span>Scan to verify</span></div></div>
  <div class="ec-id">Certificate ID: {{certificateId}} &middot; Issued {{issuedAtLong}} &middot; Verified at arms.iiuc.net</div>
</div>`,
    css: `
.ec-cert { position: relative; width: 1123px; min-height: 794px; box-sizing: border-box; background: #fdfcf7; border: 4px solid #14532d; outline: 1px solid #c9a227; outline-offset: 8px; margin: 10px; padding: 54px 70px 30px; text-align: center; font-family: Georgia, 'Times New Roman', serif; display: flex; flex-direction: column; align-items: center; }
.ec-band { position: absolute; top: 0; left: 0; right: 0; height: 14px; background: linear-gradient(90deg, #14532d, #c9a227, #14532d); }
.ec-logos { display: flex; justify-content: center; margin-top: 6px; }
.ec-org { margin-top: 12px; font-size: 16px; font-weight: 700; letter-spacing: 3px; color: #14532d; white-space: nowrap; }
.ec-title { margin-top: 26px; font-size: 64px; font-weight: 700; letter-spacing: 10px; color: #14532d; white-space: nowrap; }
.ec-sub { margin-top: 4px; font-family: Arial, sans-serif; font-size: 15px; font-weight: 700; letter-spacing: 9px; color: #b08a2e; white-space: nowrap; }
.ec-rule { margin: 24px 0 4px; width: 260px; height: 2px; background: #c9a227; position: relative; }
.ec-rule span { position: absolute; left: 50%; top: -5px; width: 12px; height: 12px; margin-left: -6px; background: #fdfcf7; border: 2px solid #c9a227; transform: rotate(45deg); }
.ec-intro { margin: 16px 0 0; font-style: italic; font-size: 17px; color: #555; white-space: nowrap; }
.ec-name { margin-top: 12px; font-family: '{{nameFont}}', cursive; font-size: 58px; color: #1f2937; white-space: nowrap; }
.ec-meta { margin: 10px 0 0; font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 1px; color: #6b7280; white-space: nowrap; }
.ec-event { margin: 6px 0 0; font-family: Arial, sans-serif; font-size: 13px; color: #374151; white-space: nowrap; }
.ectok:empty { display: none; }
.ec-foot { margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.ec-sigs { display: flex; gap: 56px; }
.ec-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-family: Arial, sans-serif; font-size: 9px; color: #6b7280; }
.ec-qr img { width: 66px; height: 66px; }
.ec-id { margin-top: 14px; font-family: Arial, sans-serif; font-size: 10px; color: #9ca3af; white-space: nowrap; }
.ec-cert .sig { text-align: center; min-width: 180px; }
.ec-cert .sig-name { font-weight: 700; font-size: 14px; white-space: nowrap; }
.ec-cert .sig-title, .ec-cert .sig-designation { font-family: Arial, sans-serif; font-size: 10px; color: #6b7280; white-space: nowrap; }`,
  },
  {
    name: 'Royal Navy & Gold',
    scope: 'global',
    isPublished: true,
    html: `
<div class="rn-cert">
  <div class="rn-orn rn-tl"></div><div class="rn-orn rn-tr"></div><div class="rn-orn rn-bl"></div><div class="rn-orn rn-br"></div>
  <div class="rn-logos">{{organizationLogosHtml}}</div>
  <div class="rn-org">{{organization}}</div>
  <div class="rn-title">CERTIFICATE</div>
  <div class="rn-sub">OF HONOR</div>
  <div class="rn-laurel">&#10038; &#10038; &#10038;</div>
  <p class="rn-intro">Awarded to</p>
  <div class="rn-name">{{memberName}}</div>
  <p class="rn-meta">{{universityId}} &middot; {{department}}</p>
  <p class="rn-event">{{eventName}}{{post}}{{servicePeriod}}</p>
  <div class="rn-foot"><div class="rn-sigs">{{signatoriesHtml}}</div><div class="rn-qr">{{qrCode}}<span>VERIFIED</span></div></div>
  <div class="rn-id">Certificate ID: {{certificateId}} &middot; Issued {{issuedAtLong}} &middot; arms.iiuc.net</div>
</div>`,
    css: `
.rn-cert { position: relative; width: 1123px; min-height: 794px; box-sizing: border-box; background: radial-gradient(ellipse at center, #1e3a5f 0%, #0b1e35 78%); border: 3px solid #c9a227; margin: 12px; padding: 52px 72px 30px; text-align: center; color: #e8e3d3; font-family: Georgia, serif; display: flex; flex-direction: column; align-items: center; }
.rn-orn { position: absolute; width: 54px; height: 54px; border-color: #c9a227; border-style: solid; }
.rn-tl { top: 14px; left: 14px; border-width: 3px 0 0 3px; }
.rn-tr { top: 14px; right: 14px; border-width: 3px 3px 0 0; }
.rn-bl { bottom: 14px; left: 14px; border-width: 0 0 3px 3px; }
.rn-br { bottom: 14px; right: 14px; border-width: 0 3px 3px 0; }
.rn-logos { display: flex; justify-content: center; }
.rn-org { margin-top: 14px; font-family: Arial, sans-serif; font-size: 15px; font-weight: 700; letter-spacing: 4px; color: #d4af37; white-space: nowrap; }
.rn-title { margin-top: 28px; font-size: 70px; font-weight: 700; letter-spacing: 12px; color: #f5eeda; white-space: nowrap; }
.rn-sub { margin-top: 2px; font-family: Arial, sans-serif; font-size: 16px; font-weight: 700; letter-spacing: 12px; color: #c9a227; white-space: nowrap; }
.rn-laurel { margin-top: 14px; color: #c9a227; font-size: 18px; letter-spacing: 8px; }
.rn-intro { margin: 18px 0 0; font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 3px; text-transform: uppercase; color: #a8b8cc; white-space: nowrap; }
.rn-name { margin-top: 10px; font-family: '{{nameFont}}', cursive; font-size: 62px; color: #ffffff; white-space: nowrap; }
.rn-meta { margin: 12px 0 0; font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 1.5px; color: #c8d3e0; white-space: nowrap; }
.rn-event { margin: 6px 0 0; font-family: Arial, sans-serif; font-size: 13px; color: #d4af37; white-space: nowrap; }
.rn-foot { margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.rn-sigs { display: flex; gap: 56px; }
.rn-sigs .sig { border-top: 1px solid #c9a227; padding-top: 8px; min-width: 180px; text-align: center; }
.rn-sigs .sig-name { font-weight: 700; font-size: 14px; color: #f5eeda; white-space: nowrap; }
.rn-sigs .sig-title, .rn-sigs .sig-designation { font-family: Arial, sans-serif; font-size: 10px; color: #a8b8cc; white-space: nowrap; }
.rn-qr { display: flex; flex-direction: column; align-items: center; gap: 5px; font-family: Arial, sans-serif; font-size: 9px; letter-spacing: 2px; color: #d4af37; }
.rn-qr img { width: 66px; height: 66px; background: #fff; padding: 4px; }
.rn-id { margin-top: 16px; font-family: Arial, sans-serif; font-size: 10px; letter-spacing: 1.5px; color: #8fa3ba; white-space: nowrap; }`,
  },
  {
    name: 'Rose Blush Elegance',
    scope: 'global',
    isPublished: true,
    html: `
<div class="rb-cert">
  <div class="rb-flower rb-f1"></div><div class="rb-flower rb-f2"></div><div class="rb-flower rb-f3"></div>
  <div class="rb-logos">{{organizationLogosHtml}}</div>
  <div class="rb-org">{{organization}}</div>
  <div class="rb-title">Certificate</div>
  <div class="rb-sub">OF APPRECIATION</div>
  <p class="rb-intro">With gratitude, presented to</p>
  <div class="rb-name">{{memberName}}</div>
  <div class="rb-line"></div>
  <p class="rb-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="rb-event">{{eventName}}{{post}}</p>
  <div class="rb-foot"><div class="rb-sigs">{{signatoriesHtml}}</div><div class="rb-qr">{{qrCode}}<span>Scan to verify</span></div></div>
  <div class="rb-id">Certificate ID: {{certificateId}} &middot; Issued {{issuedAtLong}} &middot; Verified at arms.iiuc.net</div>
</div>`,
    css: `
.rb-cert { position: relative; overflow: hidden; width: 1123px; min-height: 794px; box-sizing: border-box; background: #fff9f7; border: 2px solid #e8b4b8; margin: 12px; padding: 52px 74px 30px; text-align: center; font-family: 'Segoe UI', Arial, sans-serif; display: flex; flex-direction: column; align-items: center; }
.rb-flower { position: absolute; border-radius: 50%; background: radial-gradient(circle, rgba(232,180,184,0.5), rgba(232,180,184,0) 70%); }
.rb-f1 { width: 340px; height: 340px; top: -120px; left: -100px; }
.rb-f2 { width: 280px; height: 280px; bottom: -110px; right: -80px; }
.rb-f3 { width: 170px; height: 170px; top: 240px; right: 60px; }
.rb-logos { display: flex; justify-content: center; position: relative; }
.rb-org { position: relative; margin-top: 14px; font-size: 14px; font-weight: 600; letter-spacing: 4px; text-transform: uppercase; color: #b76e79; white-space: nowrap; }
.rb-title { position: relative; margin-top: 24px; font-family: '{{nameFont}}', cursive; font-size: 82px; font-weight: 400; color: #9d4e5e; white-space: nowrap; }
.rb-sub { position: relative; margin-top: 2px; font-size: 13px; font-weight: 700; letter-spacing: 8px; color: #c98a94; white-space: nowrap; }
.rb-intro { position: relative; margin: 26px 0 0; font-style: italic; font-size: 16px; color: #8a6d72; white-space: nowrap; }
.rb-name { position: relative; margin-top: 10px; font-family: Georgia, serif; font-size: 46px; font-weight: 700; color: #5f3a42; white-space: nowrap; }
.rb-line { position: relative; margin-top: 16px; width: 300px; height: 1px; background: #e0aeb4; }
.rb-meta { position: relative; margin: 14px 0 0; font-size: 13px; letter-spacing: 1px; color: #96737a; white-space: nowrap; }
.rb-event { position: relative; margin: 6px 0 0; font-size: 13px; color: #9d4e5e; white-space: nowrap; }
.rb-foot { position: relative; margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.rb-sigs { display: flex; gap: 56px; }
.rb-sigs .sig { text-align: center; min-width: 180px; }
.rb-sigs .sig-name { font-family: Georgia, serif; font-weight: 700; font-size: 14px; color: #5f3a42; white-space: nowrap; }
.rb-sigs .sig-title, .rb-sigs .sig-designation { font-size: 10px; color: #96737a; white-space: nowrap; }
.rb-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 9px; color: #96737a; }
.rb-qr img { width: 64px; height: 64px; }
.rb-id { position: relative; margin-top: 14px; font-size: 10px; color: #c3a0a6; white-space: nowrap; }`,
  },
  {
    name: 'Midnight Modern',
    scope: 'global',
    isPublished: true,
    html: `
<div class="mm-cert">
  <div class="mm-accent"></div>
  <div class="mm-main">
    <div class="mm-logos">{{organizationLogosHtml}}</div>
    <div class="mm-kicker">{{organization}}</div>
    <div class="mm-title">CERTIFICATE</div>
    <p class="mm-intro">Presented to</p>
    <div class="mm-name">{{memberName}}</div>
    <p class="mm-meta">{{universityId}} &middot; {{department}} &middot; {{session}} &middot; {{post}}</p>
    <p class="mm-event">{{eventName}}{{servicePeriod}}</p>
    <div class="mm-foot"><div class="mm-sigs">{{signatoriesHtml}}</div><div class="mm-qr">{{qrCode}}<span>VERIFY</span></div></div>
  </div>
  <div class="mm-side"><span>{{issuedAtLong}}</span></div>
  <div class="mm-id">ID {{certificateId}} &middot; arms.iiuc.net/verify</div>
</div>`,
    css: `
.mm-cert { position: relative; width: 1123px; min-height: 794px; box-sizing: border-box; background: #111827; margin: 12px; padding: 0; font-family: Arial, Helvetica, sans-serif; display: flex; }
.mm-accent { width: 14px; background: linear-gradient(#38bdf8, #818cf8); }
.mm-main { flex: 1; padding: 54px 64px 30px; color: #e5e7eb; display: flex; flex-direction: column; }
.mm-logos { display: flex; }
.mm-kicker { margin-top: 18px; font-size: 13px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; color: #38bdf8; white-space: nowrap; }
.mm-title { margin-top: 10px; font-size: 84px; font-weight: 900; letter-spacing: 2px; color: #ffffff; white-space: nowrap; line-height: 1; }
.mm-intro { margin: 30px 0 0; font-size: 15px; letter-spacing: 3px; text-transform: uppercase; color: #9ca3af; white-space: nowrap; }
.mm-name { margin-top: 8px; font-family: '{{nameFont}}', cursive; font-size: 64px; color: #ffffff; white-space: nowrap; }
.mm-meta { margin: 16px 0 0; font-size: 14px; color: #d1d5db; white-space: nowrap; }
.mm-event { margin: 6px 0 0; font-size: 14px; font-weight: 700; color: #818cf8; white-space: nowrap; }
.mm-foot { margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #374151; padding-top: 22px; }
.mm-sigs { display: flex; gap: 52px; }
.mm-sigs .sig { min-width: 170px; }
.mm-sigs .sig-name { font-weight: 700; font-size: 14px; color: #ffffff; white-space: nowrap; }
.mm-sigs .sig-title, .mm-sigs .sig-designation { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: #9ca3af; white-space: nowrap; }
.mm-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 9px; letter-spacing: 2px; color: #9ca3af; }
.mm-qr img { width: 62px; height: 62px; background: #fff; padding: 3px; }
.mm-side { width: 58px; background: #0b1220; display: flex; align-items: center; justify-content: center; }
.mm-side span { writing-mode: vertical-rl; font-size: 11px; letter-spacing: 3px; color: #6b7280; white-space: nowrap; }
.mm-id { position: absolute; bottom: 10px; left: 90px; font-size: 10px; color: #4b5563; white-space: nowrap; }`,
  },
  {
    name: 'Ocean Teal Wave',
    scope: 'global',
    isPublished: true,
    html: `
<div class="ot-cert">
  <div class="ot-wave"></div>
  <div class="ot-logos">{{organizationLogosHtml}}</div>
  <div class="ot-org">{{organization}}</div>
  <div class="ot-title">Certificate of Achievement</div>
  <p class="ot-intro">This is to certify that</p>
  <div class="ot-name">{{memberName}}</div>
  <p class="ot-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="ot-event">{{eventName}}{{post}}{{servicePeriod}}</p>
  <div class="ot-foot"><div class="ot-sigs">{{signatoriesHtml}}</div><div class="ot-qr">{{qrCode}}<span>Scan to verify</span></div></div>
  <div class="ot-id">Certificate ID: {{certificateId}} &middot; Issued {{issuedAtLong}} &middot; Verified at arms.iiuc.net</div>
</div>`,
    css: `
.ot-cert { position: relative; overflow: hidden; width: 1123px; min-height: 794px; box-sizing: border-box; background: #f2fbfa; margin: 12px; padding: 110px 74px 30px; text-align: center; font-family: 'Segoe UI', Arial, sans-serif; display: flex; flex-direction: column; align-items: center; }
.ot-wave { position: absolute; top: 0; left: 0; right: 0; height: 190px; background: linear-gradient(120deg, #0f766e, #14b8a6 55%, #2dd4bf); border-radius: 0 0 50% 50% / 0 0 90px 90px; }
.ot-logos { position: relative; display: flex; justify-content: center; margin-top: -58px; }
.ot-org { position: relative; margin-top: 62px; font-size: 14px; font-weight: 800; letter-spacing: 4px; text-transform: uppercase; color: #0f766e; white-space: nowrap; }
.ot-title { position: relative; margin-top: 12px; font-size: 46px; font-weight: 800; color: #134e4a; white-space: nowrap; }
.ot-intro { position: relative; margin: 22px 0 0; font-size: 15px; color: #5f857f; white-space: nowrap; }
.ot-name { position: relative; margin-top: 8px; font-family: '{{nameFont}}', cursive; font-size: 60px; color: #0f766e; white-space: nowrap; }
.ot-meta { position: relative; margin: 14px 0 0; font-size: 13px; letter-spacing: 1px; color: #527a74; white-space: nowrap; }
.ot-event { position: relative; margin: 6px 0 0; font-size: 13px; font-weight: 600; color: #0f766e; white-space: nowrap; }
.ot-foot { position: relative; margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.ot-sigs { display: flex; gap: 56px; }
.ot-sigs .sig { text-align: center; min-width: 180px; border-top: 2px solid #99e5dc; padding-top: 8px; }
.ot-sigs .sig-name { font-weight: 700; font-size: 14px; color: #134e4a; white-space: nowrap; }
.ot-sigs .sig-title, .ot-sigs .sig-designation { font-size: 10px; color: #527a74; white-space: nowrap; }
.ot-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 9px; color: #527a74; }
.ot-qr img { width: 64px; height: 64px; }
.ot-id { position: relative; margin-top: 14px; font-size: 10px; color: #8fb3ad; white-space: nowrap; }`,
  },
  {
    name: 'Vintage Parchment',
    scope: 'global',
    isPublished: true,
    html: `
<div class="vp-cert">
  <div class="vp-logos">{{organizationLogosHtml}}</div>
  <div class="vp-org">{{organization}}</div>
  <div class="vp-deco">&#10087;</div>
  <div class="vp-title">CERTIFICATE</div>
  <div class="vp-sub">OF MERIT</div>
  <p class="vp-intro">Be it known that</p>
  <div class="vp-name">{{memberName}}</div>
  <p class="vp-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="vp-event">{{eventName}}{{post}}{{servicePeriod}}</p>
  <div class="vp-foot"><div class="vp-sigs">{{signatoriesHtml}}</div><div class="vp-seal">SEAL</div><div class="vp-qr">{{qrCode}}<span>Verify</span></div></div>
  <div class="vp-id">Certificate ID: {{certificateId}} &middot; Issued {{issuedAtLong}} &middot; Verified at arms.iiuc.net</div>
</div>`,
    css: `
.vp-cert { position: relative; width: 1123px; min-height: 794px; box-sizing: border-box; background: #f7ecd2; background-image: radial-gradient(ellipse at top left, rgba(160,120,60,0.14), transparent 55%), radial-gradient(ellipse at bottom right, rgba(160,120,60,0.14), transparent 55%); border: 6px double #8a6d3b; outline: 1px solid #b39b6d; outline-offset: 10px; margin: 14px; padding: 50px 78px 28px; text-align: center; font-family: Georgia, 'Times New Roman', serif; color: #4a3820; display: flex; flex-direction: column; align-items: center; }
.vp-logos { display: flex; justify-content: center; }
.vp-org { margin-top: 14px; font-size: 16px; font-weight: 700; letter-spacing: 5px; text-transform: uppercase; white-space: nowrap; }
.vp-deco { margin-top: 12px; font-size: 22px; color: #8a6d3b; }
.vp-title { margin-top: 6px; font-size: 66px; font-weight: 700; letter-spacing: 14px; white-space: nowrap; }
.vp-sub { margin-top: 2px; font-size: 15px; letter-spacing: 10px; color: #8a6d3b; white-space: nowrap; }
.vp-intro { margin: 30px 0 0; font-style: italic; font-size: 17px; color: #6d5738; white-space: nowrap; }
.vp-name { margin-top: 10px; font-family: '{{nameFont}}', cursive; font-size: 60px; color: #3d2c14; white-space: nowrap; }
.vp-meta { margin: 14px 0 0; font-size: 13px; letter-spacing: 1.5px; color: #6d5738; white-space: nowrap; }
.vp-event { margin: 6px 0 0; font-size: 14px; font-style: italic; color: #4a3820; white-space: nowrap; }
.vp-foot { margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.vp-sigs { display: flex; gap: 52px; }
.vp-sigs .sig { text-align: center; min-width: 175px; border-top: 1px solid #8a6d3b; padding-top: 7px; }
.vp-sigs .sig-name { font-weight: 700; font-size: 14px; white-space: nowrap; }
.vp-sigs .sig-title, .vp-sigs .sig-designation { font-size: 10px; color: #6d5738; white-space: nowrap; }
.vp-seal { width: 84px; height: 84px; border-radius: 50%; border: 3px double #8a6d3b; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; letter-spacing: 2px; color: #8a6d3b; }
.vp-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-family: Arial, sans-serif; font-size: 9px; color: #6d5738; }
.vp-qr img { width: 60px; height: 60px; }
.vp-id { margin-top: 14px; font-size: 10px; letter-spacing: 1px; color: #97835f; white-space: nowrap; }`,
  },
  {
    name: 'Minimal Mono',
    scope: 'global',
    isPublished: true,
    html: `
<div class="mn-cert">
  <div class="mn-top"><span class="mn-org">{{organization}}</span><span class="mn-no">No. {{certificateId}}</span></div>
  <div class="mn-logos">{{organizationLogosHtml}}</div>
  <div class="mn-title">Certificate</div>
  <p class="mn-intro">Awarded to</p>
  <div class="mn-name">{{memberName}}</div>
  <div class="mn-grid">
    <div><label>University ID</label><span>{{universityId}}</span></div>
    <div><label>Department</label><span>{{department}}</span></div>
    <div><label>Session</label><span>{{session}}</span></div>
    <div><label>Role</label><span>{{post}}</span></div>
    <div><label>Event</label><span>{{eventName}}</span></div>
    <div><label>Period</label><span>{{servicePeriod}}</span></div>
  </div>
  <div class="mn-foot"><div class="mn-sigs">{{signatoriesHtml}}</div><div class="mn-qr">{{qrCode}}<span>VERIFY AT ARMS.IIUC.NET</span></div></div>
  <div class="mn-id">Issued {{issuedAtLong}} &middot; {{issuedBy}}</div>
</div>`,
    css: `
.mn-cert { width: 1123px; min-height: 794px; box-sizing: border-box; background: #ffffff; border: 1px solid #111111; margin: 12px; padding: 48px 64px 28px; font-family: Arial, Helvetica, sans-serif; color: #111111; display: flex; flex-direction: column; }
.mn-top { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 3px solid #111111; padding-bottom: 12px; }
.mn-org { font-size: 15px; font-weight: 900; letter-spacing: 3px; text-transform: uppercase; white-space: nowrap; }
.mn-no { font-size: 11px; letter-spacing: 1px; color: #555555; white-space: nowrap; }
.mn-logos { display: flex; margin-top: 20px; }
.mn-title { margin-top: 16px; font-size: 92px; font-weight: 900; letter-spacing: -1px; line-height: 1; white-space: nowrap; }
.mn-intro { margin: 20px 0 0; font-size: 12px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; color: #555555; white-space: nowrap; }
.mn-name { margin-top: 6px; font-family: '{{nameFont}}', cursive; font-size: 60px; white-space: nowrap; }
.mn-grid { margin-top: 28px; display: grid; grid-template-columns: 1fr 1fr 1fr; border-top: 1px solid #111111; border-left: 1px solid #111111; }
.mn-grid > div { border-right: 1px solid #111111; border-bottom: 1px solid #111111; padding: 10px 14px; min-height: 52px; }
.mn-grid label { display: block; font-size: 9px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #777777; margin-bottom: 4px; }
.mn-grid span { font-size: 14px; font-weight: 700; white-space: nowrap; }
.mn-foot { margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; padding-top: 24px; }
.mn-sigs { display: flex; gap: 52px; }
.mn-sigs .sig { min-width: 175px; border-top: 2px solid #111111; padding-top: 7px; }
.mn-sigs .sig-name { font-weight: 900; font-size: 14px; white-space: nowrap; }
.mn-sigs .sig-title, .mn-sigs .sig-designation { font-size: 10px; color: #555555; white-space: nowrap; }
.mn-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 9px; font-weight: 700; letter-spacing: 1px; color: #555555; }
.mn-qr img { width: 62px; height: 62px; }
.mn-id { margin-top: 12px; font-size: 10px; letter-spacing: 1px; color: #777777; white-space: nowrap; }`,
  },
  {
    name: 'Sunset Amber',
    scope: 'global',
    isPublished: true,
    html: `
<div class="sa-cert">
  <div class="sa-head"><div class="sa-logos">{{organizationLogosHtml}}</div><div class="sa-org">{{organization}}</div></div>
  <div class="sa-title">Certificate</div>
  <div class="sa-sub">OF PARTICIPATION</div>
  <p class="sa-intro">Proudly presented to</p>
  <div class="sa-name">{{memberName}}</div>
  <p class="sa-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="sa-event">{{eventName}}{{post}}{{servicePeriod}}</p>
  <div class="sa-pills"><span>{{issuedAtLong}}</span><span>{{certificateId}}</span></div>
  <div class="sa-foot"><div class="sa-sigs">{{signatoriesHtml}}</div><div class="sa-qr">{{qrCode}}<span>Scan to verify</span></div></div>
</div>`,
    css: `
.sa-cert { width: 1123px; min-height: 794px; box-sizing: border-box; background: #fffaf2; margin: 12px; padding: 0 0 30px; text-align: center; font-family: 'Segoe UI', Arial, sans-serif; display: flex; flex-direction: column; align-items: center; overflow: hidden; }
.sa-head { width: 100%; background: linear-gradient(120deg, #f59e0b, #ea580c 60%, #dc2626); padding: 34px 64px 26px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; }
.sa-logos { display: flex; justify-content: center; }
.sa-org { margin-top: 10px; font-size: 14px; font-weight: 800; letter-spacing: 4px; text-transform: uppercase; color: #ffffff; white-space: nowrap; }
.sa-title { margin-top: 34px; font-size: 74px; font-weight: 900; color: #431407; white-space: nowrap; line-height: 1; }
.sa-sub { margin-top: 6px; font-size: 15px; font-weight: 800; letter-spacing: 10px; color: #ea580c; white-space: nowrap; }
.sa-intro { margin: 26px 0 0; font-size: 15px; color: #78716c; white-space: nowrap; }
.sa-name { margin-top: 8px; font-family: '{{nameFont}}', cursive; font-size: 62px; color: #7c2d12; white-space: nowrap; }
.sa-meta { margin: 14px 0 0; font-size: 13px; letter-spacing: 1px; color: #78716c; white-space: nowrap; }
.sa-event { margin: 6px 0 0; font-size: 13px; font-weight: 600; color: #9a3412; white-space: nowrap; }
.sa-pills { margin-top: 18px; display: flex; gap: 10px; }
.sa-pills span { background: #ffedd5; color: #9a3412; border: 1px solid #fed7aa; border-radius: 999px; padding: 6px 16px; font-size: 11px; font-weight: 700; white-space: nowrap; }
.sa-foot { margin-top: auto; width: 100%; padding: 0 64px; box-sizing: border-box; display: flex; justify-content: space-between; align-items: flex-end; }
.sa-sigs { display: flex; gap: 52px; }
.sa-sigs .sig { text-align: center; min-width: 175px; border-top: 2px solid #fdba74; padding-top: 8px; }
.sa-sigs .sig-name { font-weight: 700; font-size: 14px; color: #431407; white-space: nowrap; }
.sa-sigs .sig-title, .sa-sigs .sig-designation { font-size: 10px; color: #78716c; white-space: nowrap; }
.sa-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 9px; color: #78716c; }
.sa-qr img { width: 62px; height: 62px; }`,
  },
  {
    name: 'Forest Botanical',
    scope: 'global',
    isPublished: true,
    html: `
<div class="fb-cert">
  <div class="fb-leaf fb-l1"></div><div class="fb-leaf fb-l2"></div><div class="fb-leaf fb-l3"></div>
  <div class="fb-logos">{{organizationLogosHtml}}</div>
  <div class="fb-org">{{organization}}</div>
  <div class="fb-title">CERTIFICATE</div>
  <div class="fb-sub">OF APPRECIATION</div>
  <p class="fb-intro">Presented with appreciation to</p>
  <div class="fb-name">{{memberName}}</div>
  <p class="fb-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="fb-event">{{eventName}}{{post}}{{servicePeriod}}</p>
  <div class="fb-foot"><div class="fb-sigs">{{signatoriesHtml}}</div><div class="fb-qr">{{qrCode}}<span>Scan to verify</span></div></div>
  <div class="fb-id">Certificate ID: {{certificateId}} &middot; Issued {{issuedAtLong}} &middot; Verified at arms.iiuc.net</div>
</div>`,
    css: `
.fb-cert { position: relative; overflow: hidden; width: 1123px; min-height: 794px; box-sizing: border-box; background: #f4f8f1; border: 3px solid #2f5233; margin: 12px; padding: 52px 72px 30px; text-align: center; font-family: Georgia, serif; display: flex; flex-direction: column; align-items: center; }
.fb-leaf { position: absolute; background: #dcead3; border-radius: 0 60% 0 60%; }
.fb-l1 { width: 260px; height: 260px; top: -90px; right: -70px; transform: rotate(24deg); }
.fb-l2 { width: 190px; height: 190px; bottom: -70px; left: -60px; transform: rotate(200deg); }
.fb-l3 { width: 120px; height: 120px; top: 300px; left: 40px; transform: rotate(140deg); opacity: 0.7; }
.fb-logos { position: relative; display: flex; justify-content: center; }
.fb-org { position: relative; margin-top: 14px; font-family: Arial, sans-serif; font-size: 14px; font-weight: 800; letter-spacing: 4px; text-transform: uppercase; color: #2f5233; white-space: nowrap; }
.fb-title { position: relative; margin-top: 26px; font-size: 64px; font-weight: 700; letter-spacing: 8px; color: #243d27; white-space: nowrap; }
.fb-sub { position: relative; margin-top: 4px; font-family: Arial, sans-serif; font-size: 13px; font-weight: 700; letter-spacing: 8px; color: #7d9b6a; white-space: nowrap; }
.fb-intro { position: relative; margin: 28px 0 0; font-style: italic; font-size: 16px; color: #5c7355; white-space: nowrap; }
.fb-name { position: relative; margin-top: 10px; font-family: '{{nameFont}}', cursive; font-size: 60px; color: #2f5233; white-space: nowrap; }
.fb-meta { position: relative; margin: 14px 0 0; font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 1px; color: #5c7355; white-space: nowrap; }
.fb-event { position: relative; margin: 6px 0 0; font-family: Arial, sans-serif; font-size: 13px; font-weight: 600; color: #2f5233; white-space: nowrap; }
.fb-foot { position: relative; margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.fb-sigs { display: flex; gap: 54px; }
.fb-sigs .sig { text-align: center; min-width: 175px; }
.fb-sigs .sig-name { font-weight: 700; font-size: 14px; color: #243d27; white-space: nowrap; }
.fb-sigs .sig-title, .fb-sigs .sig-designation { font-family: Arial, sans-serif; font-size: 10px; color: #5c7355; white-space: nowrap; }
.fb-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-family: Arial, sans-serif; font-size: 9px; color: #5c7355; }
.fb-qr img { width: 62px; height: 62px; }
.fb-id { position: relative; margin-top: 14px; font-family: Arial, sans-serif; font-size: 10px; color: #93a98b; white-space: nowrap; }`,
  },
  {
    name: 'Royal Purple Award',
    scope: 'global',
    isPublished: true,
    html: `
<div class="rp-cert">
  <div class="rp-ring"></div>
  <div class="rp-logos">{{organizationLogosHtml}}</div>
  <div class="rp-org">{{organization}}</div>
  <div class="rp-medal">&#9733;</div>
  <div class="rp-title">CERTIFICATE</div>
  <div class="rp-sub">OF EXCELLENCE</div>
  <div class="rp-rule"></div>
  <p class="rp-intro">Honoring</p>
  <div class="rp-name">{{memberName}}</div>
  <p class="rp-meta">{{universityId}} &middot; {{department}} &middot; {{session}}</p>
  <p class="rp-event">{{eventName}}{{post}}{{servicePeriod}}</p>
  <div class="rp-foot"><div class="rp-sigs">{{signatoriesHtml}}</div><div class="rp-qr">{{qrCode}}<span>SCAN TO VERIFY</span></div></div>
  <div class="rp-id">Certificate ID: {{certificateId}} &middot; {{issuedAtLong}} &middot; arms.iiuc.net</div>
</div>`,
    css: `
.rp-cert { position: relative; width: 1123px; min-height: 794px; box-sizing: border-box; background: linear-gradient(160deg, #2e1065, #4c1d95 55%, #6d28d9); margin: 12px; padding: 52px 72px 30px; text-align: center; color: #ede9fe; font-family: Georgia, serif; display: flex; flex-direction: column; align-items: center; }
.rp-ring { position: absolute; inset: 16px; border: 2px solid rgba(255,215,0,0.65); outline: 1px solid rgba(255,215,0,0.35); outline-offset: 7px; pointer-events: none; }
.rp-logos { display: flex; justify-content: center; position: relative; }
.rp-org { position: relative; margin-top: 14px; font-family: Arial, sans-serif; font-size: 14px; font-weight: 800; letter-spacing: 5px; text-transform: uppercase; color: #fbbf24; white-space: nowrap; }
.rp-medal { position: relative; margin-top: 16px; width: 64px; height: 64px; border-radius: 50%; border: 3px solid #fbbf24; color: #fbbf24; font-size: 32px; display: flex; align-items: center; justify-content: center; background: rgba(255,215,0,0.10); }
.rp-title { position: relative; margin-top: 18px; font-size: 66px; font-weight: 700; letter-spacing: 10px; color: #ffffff; white-space: nowrap; }
.rp-sub { position: relative; margin-top: 4px; font-family: Arial, sans-serif; font-size: 14px; font-weight: 700; letter-spacing: 10px; color: #fbbf24; white-space: nowrap; }
.rp-rule { position: relative; margin-top: 20px; width: 240px; height: 2px; background: linear-gradient(90deg, transparent, #fbbf24, transparent); }
.rp-intro { position: relative; margin: 24px 0 0; font-style: italic; font-size: 16px; color: #c4b5fd; white-space: nowrap; }
.rp-name { position: relative; margin-top: 10px; font-family: '{{nameFont}}', cursive; font-size: 62px; color: #ffffff; white-space: nowrap; }
.rp-meta { position: relative; margin: 14px 0 0; font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 1.5px; color: #ddd6fe; white-space: nowrap; }
.rp-event { position: relative; margin: 6px 0 0; font-family: Arial, sans-serif; font-size: 13px; font-weight: 600; color: #fbbf24; white-space: nowrap; }
.rp-foot { position: relative; margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.rp-sigs { display: flex; gap: 54px; }
.rp-sigs .sig { text-align: center; min-width: 175px; border-top: 1px solid rgba(251,191,36,0.7); padding-top: 8px; }
.rp-sigs .sig-name { font-weight: 700; font-size: 14px; color: #ffffff; white-space: nowrap; }
.rp-sigs .sig-title, .rp-sigs .sig-designation { font-family: Arial, sans-serif; font-size: 10px; color: #c4b5fd; white-space: nowrap; }
.rp-qr { display: flex; flex-direction: column; align-items: center; gap: 5px; font-family: Arial, sans-serif; font-size: 9px; letter-spacing: 2px; color: #fbbf24; }
.rp-qr img { width: 64px; height: 64px; background: #fff; padding: 4px; }
.rp-id { position: relative; margin-top: 16px; font-family: Arial, sans-serif; font-size: 10px; letter-spacing: 1.5px; color: #a78bfa; white-space: nowrap; }`,
  },
];
