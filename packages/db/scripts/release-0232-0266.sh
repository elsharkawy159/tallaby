#!/usr/bin/env bash
# Steps 1 to 3 of docs/ops/partners-setup.md in one go: 0232 to 0266, without
# 0243 (that one comes after the push). Run it by hand, in a terminal:
#
#   bash packages/db/scripts/release-0232-0266.sh
#
# It asks for the database address and never shows or saves it. Each group is
# rehearsed (run, then undone), then run in one transaction, then checked. It
# stops at the first problem. Run it again any time: a finished group is skipped.
#
# Nothing it sets outlives its transaction: the address is Supabase's pooler,
# and a setting left on a connection would reach the live apps.
set -uo pipefail
cd "$(dirname "$0")/../migrations" || exit 1

command -v psql >/dev/null || export PATH="$PATH:/c/Program Files/PostgreSQL/19/bin:/c/Program Files/PostgreSQL/17/bin"
command -v psql >/dev/null || { echo "STOP: psql isn't installed"; exit 1; }
export PGCLIENTENCODING=UTF8
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

stop() { echo; echo "STOP: $*"; echo "Groups marked 'done' stay done. Send this to Claude, and don't push."; exit 1; }
ask() { psql "$DB" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

# The files of a group without their own BEGIN, COMMIT and session settings.
sql_of() {
  sed -E -e 's/\r$//' -e '/^(BEGIN|COMMIT);/d' -e '/^RESET lock_timeout;/d' \
    -e 's/^SET lock_timeout/SET LOCAL lock_timeout/' "$@"
}
run() { # run COMMIT|ROLLBACK files...
  local end=$1; shift
  { echo "BEGIN;"; for f in "$@"; do sql_of "$f"; echo; done; echo "$end;"; } > "$TMP/run.sql"
  psql "$DB" -X -q -v ON_ERROR_STOP=1 -f "$TMP/run.sql" > "$TMP/out.txt" 2>&1 && return 0
  grep -v NOTICE "$TMP/out.txt"
  return 1
}

# group "name" "true when it is already there" "check" "answer of the check" files...
group() {
  local name=$1 there=$2 check=$3 want=$4 got; shift 4
  for f in "$@"; do [ -f "$f" ] || stop "$f is missing"; done
  got=$(ask "SELECT $there") || stop "no answer from the database at $name"
  if [ "$got" = t ]; then echo "$name: already there"
  else
    run ROLLBACK "$@" || stop "$name: the rehearsal failed, nothing of it was changed"
    [ "$(ask "SELECT $there")" = f ] || stop "$name: the rehearsal wasn't undone"
    run COMMIT "$@" || stop "$name failed, nothing of it was changed"
    echo "$name: done"
  fi
  got=$(ask "SELECT $check") || stop "$name: its check failed"
  [ "$got" = "$want" ] || stop "$name: the check says '$got', not '$want'"
}
locked() { # how many of these tables exist with row security on
  echo "(SELECT count(*) FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relrowsecurity AND relname IN ($1))"
}
columns() { # columns table 'a', 'b'
  echo "(SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '$1' AND column_name IN ($2))"
}
there() { echo "to_regclass('public.$1') IS NOT NULL"; }

DB=${RELEASE_DATABASE_URL:-}
if [ -z "$DB" ]; then
  echo "Supabase > Connect > Session pooler (port 5432), with the password."
  read -rsp "Database address (it isn't shown): " DB; echo
fi
DB=${DB//[$'\r\n ']/}
SELLERS=$(ask "SELECT count(*) FROM public.sellers") || { echo "STOP: the address or password is wrong. Nothing was changed."; exit 1; }
echo "Connected: $SELLERS sellers."

[ "$(ask "SELECT current_setting('timezone')")" = UTC ] || stop "the database clock isn't UTC"
[ "$(ask "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.sellers'::regclass")" = t ] || stop "row security of sellers is off"
[ "$(ask "SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sellers'")" = 0 ] || stop "sellers has a policy"
[ "$(ask "SELECT count(*) FROM public.platform_switches WHERE key IN ('partners_open', 'sales_team_open') AND enabled")" = 0 ] || stop "partners_open or sales_team_open is on"

group "0232 to 0240" "$(there theme_reviews)" \
  "$(columns orders "'delivery_method'") || ' ' || $(locked "'store_expenses', 'theme_reviews'")" "1 2" \
  0232_order_delivery_method.sql 0233_plan_periods_and_billing_details.sql 0234_staff_switches.sql \
  0235_store_expenses.sql 0236_email_campaign_design.sql 0237_store_affiliates.sql 0238_theme_files.sql \
  0239_supplier_products.sql 0240_theme_reviews.sql

# 0242 must never run again after 0244, and changes who money belongs to: sums before and after.
if [ "$(ask "SELECT $(there partners)")" = f ]; then
  PARITY=../scripts/check-partners-parity.sql
  psql "$DB" -X -At -v ON_ERROR_STOP=1 -f $PARITY > "$TMP/before.txt" || stop "0242: no sums"
  group "0242" "$(there partners)" \
    "count(*) FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.contype = 'f' AND c.confrelid = 'public.sellers'::regclass AND a.attname IN ('referrer_seller_id', 'referred_by_seller_id')" 0 \
    0242_partners.sql
  psql "$DB" -X -At -v ON_ERROR_STOP=1 -f $PARITY > "$TMP/after.txt" || stop "0242: no sums afterwards"
  diff "$TMP/before.txt" "$TMP/after.txt" || stop "0242 is on, but the sums above differ"
  echo "      sums equal, $(ask "SELECT count(*) FROM public.partners") partners"
else echo "0242: already there"; fi

group "0244 to 0246" "$(there hr_messages)" \
  "is_reserved_subdomain('careers') AND is_reserved_subdomain('partners')" t \
  0244_careers.sql 0245_careers_interviews.sql 0246_careers_messages.sql

group "0247" "$(there sales_members)" \
  "$(locked "'admin_grants', 'sales_templates', 'sales_template_private', 'sales_members', 'sales_member_periods', 'sales_plan_versions', 'sales_plan_private', 'sales_plan_history'")" 8 \
  0247_sales_team.sql

group "0248" "$(there merchant_acquisitions)" \
  "$(locked "'merchant_acquisitions', 'merchant_acquisition_events', 'sales_credits'") || ' ' || $(columns sellers "'signup_origin'") || ' ' || (SELECT count(*) FROM platform_switches WHERE key = 'sales_origin_repair')" "3 1 1" \
  0248_merchant_origin.sql

FIRST=$(ask "SELECT $(there merchant_first_payments)")
group "0249" "$(there merchant_first_payments)" \
  "$(locked "'merchant_first_payments', 'sales_payment_minimums', 'sales_settings'")" 3 \
  0249_first_payments.sql
if [ "$FIRST" = f ]; then
  echo "      $(ask "SELECT count(*) || ' paid before, ' || count(*) FILTER (WHERE rewardable) || ' can be credited (must be 0)' FROM merchant_first_payments")"
fi

group "0250" "$(there sales_invitations)" "$(locked "'sales_invitations'")" 1 0250_sales_invitations.sql
group "0251" "$(there merchant_invites)" "$(locked "'merchant_invites', 'merchant_invite_opt_outs'")" 2 0251_merchant_invites.sql
group "0252" "$(there merchant_invite_links)" "$(locked "'merchant_invite_links', 'merchant_invite_stop_links'")" 2 0252_merchant_invite_emails.sql
group "0253" "$(columns merchant_invites "'note_key'") = 1" \
  "$(columns merchant_invites "'industry', 'website', 'social_links', 'cancelled_at', 'note_key'")" 5 0253_merchant_invite_details.sql
group "0254" "$(there partner_link_clicks)" \
  "$(locked "'partner_link_clicks', 'sales_link_clicks'") || ' ' || $(columns sellers "'referral_source', 'partner_contact_consent_at'")" "2 2" \
  0254_partner_clicks_and_contact.sql

# 0256 and 0259 are on production since 2027-01-01. They run again because 0242
# and 0244 took `chat` off the reserved names.
PROVIDERS="(SELECT pg_get_constraintdef(oid) LIKE '%opay%shipblu%' FROM pg_constraint WHERE conname = 'store_integrations_provider_check' AND conrelid = 'public.store_integrations'::regclass)"
group "0255 to 0257 and 0259" "$PROVIDERS AND is_reserved_subdomain('chat')" \
  "$PROVIDERS AND is_reserved_subdomain('chat') AND is_reserved_subdomain('careers') AND is_reserved_subdomain('partners')" t \
  0255_more_payment_gateways.sql 0256_store_chat.sql 0257_shipblu.sql 0259_chat_external.sql

group "0258, 0260 to 0263, 0265 and 0266" "$(there sales_lead_activities_kind_idx)" \
  "$(locked "'sales_leads', 'sales_lead_activities', 'sales_lead_imports', 'sales_merchant_requests', 'sales_case_decisions'") || ' ' || (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('sellers_signup_email_idx', 'sales_lead_activities_kind_idx'))" "5 2" \
  0258_sales_leads.sql 0260_sales_leads_forgotten.sql 0261_sales_merchant_cases.sql 0262_sales_lead_entry_key.sql \
  0263_sales_request_end.sql 0265_sales_final_fixes.sql 0266_lead_activities_by_kind.sql

group "0264" "$(there partner_terms)" "$(locked "'partner_terms'")" 1 0264_partner_terms.sql

GRANTS=$(ask "SELECT count(*) FROM public.admin_grants WHERE permission = 'sales.compensation'")
if [ "$GRANTS" = 0 ] && [ -t 0 ]; then
  echo
  echo "Who may see and set salaries in Admin > Sales team? The first person is set here, the rest in Admin."
  read -rp "The owner's Admin email (Enter to do it later): " OWNER
  if [ -n "$OWNER" ]; then
    echo "INSERT INTO public.admin_grants (user_id, permission) SELECT id, 'sales.compensation' FROM public.users WHERE lower(email) = lower(:'email') AND role::text IN ('admin', 'super_admin') AND is_verified AND is_suspended IS NOT TRUE ON CONFLICT DO NOTHING;" \
      | psql "$DB" -X -v ON_ERROR_STOP=1 -v email="$OWNER" || stop "the owner's access wasn't saved"
    echo "INSERT 0 1 means saved. INSERT 0 0 means that email isn't a verified admin: run this script again."
  fi
fi

echo
echo "ALL DONE. 0243 is not run: it comes after every app runs the new code."
