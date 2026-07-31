# Email DNS — agencybeats.com

How mail authentication is configured for `agencybeats.com`, what was removed
and why, and what is deliberately left undone.

Established 2026-07-30. Verify with `dig` before trusting any claim here.

---

## Where the records live

The domain is **registered at Namecheap** but its nameservers are delegated to
**Cloudflare** (`tia`/`mitchell.ns.cloudflare.com`). Records added in
Namecheap's Advanced DNS panel are never served. All changes go in the
Cloudflare dashboard, under the `agencybeats.com` zone — not the account-level
Security Center, which cannot edit DNS.

```bash
dig +short NS agencybeats.com    # confirm before editing anything
```

## Current configuration

| Purpose | Name | Value |
|---|---|---|
| Inbound | `@` MX | Google: `aspmx.l.google.com` (1), `alt1`/`alt2` (5), `alt3`/`alt4` (10) |
| Outbound SPF | `@` TXT | `v=spf1 include:amazonses.com include:_spf.google.com ~all` |
| Outbound DKIM | `resend._domainkey` TXT | Resend's key, ends `IDAQAB` |
| Policy | `_dmarc` TXT | `v=DMARC1; p=none;` |
| Workspace proof | `@` TXT | `google-site-verification=iLaoP1s_…` |
| Resend bounce path | `send` MX + TXT | `feedback-smtp.eu-west-1.amazonses.com`, own SPF |

Two sending sources, both authorized by the one SPF record: **Resend** (via
Amazon SES) for application mail, and **Google Workspace** for humans replying
from `hello@`, `legal@`, `support@`.

Inbound addresses are Google **Groups**, not users — no license cost, and each
needs *Who can post → External* enabled or Resend's mail is refused `550 5.7.1`.
Resend counts as external even though the from-address matches the domain.

Do not touch the `send` subdomain records. They are Resend's custom return
path, which is why outbound survived the broken apex SPF described below.

---

## Records removed, and why

Both sat on the apex. Neither was ever consulted by any receiver, because both
protocols are looked up at fixed names — DKIM at `<selector>._domainkey`, DMARC
at `_dmarc`. Preserved here because DNS deletions have no undo.

### 1. Apex DKIM — a truncated paste

```
v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQ...
```

57 characters, ending in a literal `...`. Someone copied a key out of a UI that
visually truncated it and pasted the ellipsis too. The working key at
`resend._domainkey` is complete and ends `IDAQAB`. This was not a backup of
anything — it was an unusable fragment in a location nothing queries.

### 2. Apex DMARC — a policy that was never in effect

```
v=DMARC1; p=quarantine; rua=mailto:dmarc@agencybeats.com; pct=100
```

Read as though the domain enforced quarantine. It did not: the record receivers
actually consult, at `_dmarc`, says `p=none`. The `rua` address did not exist
either, so no reports were ever collected. Removed because a record that looks
authoritative and isn't is worse than no record — it misleads the next person
auditing this.

The *intent* it recorded is worth acting on, in this order:

1. ~~Create `dmarc@agencybeats.com` as a group.~~ **Done 2026-07-31.** Verified
   by sending it a probe and watching for `delivered` — the first probe bounced
   `550 5.1.1`, so the record was withheld until the address actually existed.
2. ~~Point `_dmarc`'s `rua` at it. Keep `p=none`.~~ **Done 2026-07-31.** Now
   `v=DMARC1; p=none; rua=mailto:dmarc@agencybeats.com; fo=1`.
3. **In progress — reports observed from 2026-07-31.** Watch for a couple of
   weeks, long enough to see both senders pass on legitimate mail.
4. Only then move to `p=quarantine`. Not before ~2026-08-14.

Skipping to step 4 enforces against a configuration nobody has observed
working, and both senders here are recent: Google Workspace was added and the
apex SPF was repaired the same evening this was written.

**A DMARC record must be the only one at `_dmarc`.** Step 2 was first done by
*adding* a record beside the existing `p=none` one, leaving two. Per RFC 7489
§6.6.3 a receiver that finds more than one record at `_dmarc` treats the domain
as having no DMARC policy at all — it does not pick one or merge them. For a
few minutes the domain had less coverage than before the change, and no reports
would ever have arrived. Count the records after editing, do not just confirm
the right one is present.

---

## The apex SPF defect, for the record

The apex SPF previously read:

```
v=spf1 include:_spf.agencybeats.com include:amazonses.com ~all
```

`_spf.agencybeats.com` does not exist. Per RFC 7208 an include whose target has
no SPF record yields **permerror**, which can invalidate the whole evaluation
rather than being skipped. This went unnoticed because Resend's envelope-from
lives on `send.agencybeats.com`, which carries its own working SPF — so the
apex record was never evaluated for application mail. It became load-bearing
the moment Google Workspace began sending as `@agencybeats.com`.

Now two includes, two DNS lookups, well inside the limit of ten.

---

## Operational note: Resend suppressions

After a hard bounce, Resend adds the address to a suppression list and silently
refuses further sends to it. The send appears in the log with status
`suppressed` and no delivery is attempted, so a genuinely-fixed address keeps
looking broken.

```bash
curl -s https://api.resend.com/suppressions -H "Authorization: Bearer $RESEND_API_KEY"
curl -s -X DELETE https://api.resend.com/suppressions/<id> -H "Authorization: Bearer $RESEND_API_KEY"
```

Check this before debugging anything else when a previously-bouncing address
still will not receive.

## Operational note: EMAIL_FROM

`EMAIL_FROM` is deliberately **unset** in Railway. The fallback in
`src/lib/email/send.ts` is already the correct value, so the variable existed
only as somewhere for it to drift — which it did, losing a closing `>` and
causing Resend to reject every production send with `422 Invalid from field`
until it was found. Do not re-add it.
