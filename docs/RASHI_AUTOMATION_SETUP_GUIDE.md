# Rashi Real Estate — WhatsApp & n8n CRM Automation Setup Guide

**Target System:** Shree Tower (`Odalbakra, Guwahati` · Assam RERA `RERAA KM 183 OF 2023-2024`)  
**Recommended Mode:** **Official Meta WhatsApp Cloud API + n8n + Single-Source Website CRM** *(zero ban risk, zero duplicate spreadsheets)*  
**Included Workflow File:** `docs/n8n/PROD-WA-LeadIntake-QualifyAndLog-v1.0.json` *(also downloadable inside Superadmin Studio)*

---

## Why Use Official Meta Cloud API Instead of QR Linking?
- **Official WhatsApp Business Cloud API (`n8n` + Gemini):** Free for incoming customer service conversations within the 24-hour window, never triggers spam bans on `+91 9387977977`, and records verified buyer audit trails under India's **DPDP Act 2023**.
- **Avoid Unofficial QR Gateways (`Baileys` / `wa-automation`):** Unofficial web-session scraping risks permanently disabling your main business phone number and offers no guaranteed webhook delivery.

---

## 4-Step Quick Setup (Under 15 Minutes)

### Step 1 — Copy Your Live Website Endpoints
Open **Superadmin Studio → Leads & WhatsApp Setup → Automation Wizard**:
- **Inbound Lead Webhook (`POST`):** `https://<your-domain>/api/webhooks/n8n`
- **Live Inventory Source (`GET`):** `https://<your-domain>/api/units?page=1&limit=14`

### Step 2 — Generate & Save Your Webhook Secret
1. In Studio Step 2, click **Generate Secure Secret** (creates a strong random token automatically).
2. Click **Copy Secret** for your n8n environment variables, then click **Save Webhook Settings**.
3. Header name expected by your website: `x-rashi-webhook-secret`.

### Step 3 — Import the Pre-Built n8n Workflow & Connect Meta + Gemini
1. Open your self-hosted or cloud **n8n** dashboard (`New Workflow` → `Import from File`).
2. Select **`PROD-WA-LeadIntake-QualifyAndLog-v1.0.json`** (downloaded from Studio Step 3 or `docs/n8n/`).
3. Add these environment variables inside n8n (`Settings → Variables` or container `.env`):
   - `RASHI_SITE_URL`: `https://rashi-real-estate.vercel.app` *(or your custom domain)*
   - `RASHI_N8N_WEBHOOK_SECRET`: exact secret saved in Step 2
   - `GEMINI_API_KEY`: free-tier key from [Google AI Studio](https://aistudio.google.com/)
   - `META_WA_PHONE_ID` & `META_WA_ACCESS_TOKEN`: from [Meta Developer Portal](https://developers.meta.com/) → WhatsApp → API Setup
4. Copy n8n's **Production Webhook URL** (`https://<your-n8n>/webhook/rashi-whatsapp-cloud`) into Meta's WhatsApp Webhook configuration (verify callback once) and paste your optional **Outbound n8n Webhook URL** back into Studio so website bookings also notify n8n.

### Step 4 — Test Before Going Live
1. In Studio Step 4, click **Run Connection Health Test** to confirm webhook delivery, signature verification (`401` rejection without secret), and live CRM ingestion.
2. Send `"Hi, interested in Block B 3 BHK, site visit tomorrow"` from your test phone:
   - Gemini fetches real unit data from `/api/units` (no hallucinated sqft or units).
   - Your lead automatically deduplicates by mobile number into **Leads Data Table** (`Status: New Inbound`, `Priority: HOT`) with a human coordinator confirmation note (`+91 9387977977`).

---

## Mandatory Human Checkpoint & Governance Rules
1. **No Autonomous Booking Confirmation or Legal Commitments:** The AI drafts property details and captures preferred dates, while your Guwahati sales coordinator confirms final flat availability, allotment, and stamp-duty pricing in person or on phone.
2. **Audit Log Monitoring:** Check **Recent Automation Runs** inside Studio anytime to spot failed webhook pings (`HTTP 401/500`) immediately.
3. **DPDP Consent:** Public forms default DPDP consent unchecked; incoming WhatsApp inquiries carry implicit buyer initiation within the 24-hour customer service window.

---

## Troubleshooting Quick Reference
| Symptom | Cause | Instant Fix |
| :--- | :--- | :--- |
| `401 Unauthorized` from `/api/webhooks/n8n` | Header secret mismatch | Re-copy secret from Studio Step 2 into `RASHI_N8N_WEBHOOK_SECRET` |
| Duplicate buyer creates second lead? | Should never happen if 10-digit Indian phone matches | Ensure `+91` / whitespace is normalized in Node 2 (`validate_and_normalize`) |
| Gemini timeout (`>8s`) | Network congestion | Error branch automatically logs lead cleanly to CRM without dropping buyer contact |
