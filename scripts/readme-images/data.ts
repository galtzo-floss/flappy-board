import type { BoardGroup, BoardRow } from "../../src/lib/index.js";

// Lifetime downloads for projects Peter Boling authors or maintains, as listed
// on https://github.com/pboling/pboling (scraped 2026-12). Rounded at source.
const row = (label: string, value: string, href: string): BoardRow => ({
  label,
  value,
  href: `https://github.com/${href}`,
});

export const top24: BoardRow[] = [
  row("os", "493.5M", "rdp/os"),
  row("oauth2", "290M", "ruby-oauth/oauth2"),
  row("oauth", "176.2M", "ruby-oauth/oauth"),
  row("version_gem", "157M", "ruby-oauth/version_gem"),
  row("snaky_hash", "141.7M", "ruby-oauth/snaky_hash"),
  row(
    "tree-sitter-language-pack",
    "103.2M",
    "xberg-io/tree-sitter-language-pack",
  ),
  row("resque", "56.4M", "resque/resque"),
  row("oauth-tty", "30.9M", "ruby-oauth/oauth-tty"),
  row("auth-sanitizer", "21.7M", "ruby-oauth/auth-sanitizer"),
  row("anonymous_loader", "14.8M", "ruby-oauth/anonymous_loader"),
  row("dynamoid", "13.9M", "Dynamoid/dynamoid"),
  row("ruby-openid", "13.9M", "ruby-openid/ruby-openid"),
  row("rack-openid", "8.4M", "ruby-openid/rack-openid"),
  row("flag_shih_tzu", "7.1M", "galtzo-floss/flag_shih_tzu"),
  row("omniauth-openid", "5M", "ruby-openid/omniauth-openid"),
  row("gem_bench", "3M", "galtzo-floss/gem_bench"),
  row("sanitize_email", "2.8M", "galtzo-floss/sanitize_email"),
  row("omniauth-identity", "2.5M", "omniauth/omniauth-identity"),
  row("seed_migration", "1.8M", "galtzo-floss/seed_migration"),
  row("rubocop-lts", "1.6M", "rubocop-lts/rubocop-lts"),
  row("omniauth-ldap", "778.1K", "omniauth/omniauth-ldap"),
  row("structuredmerge", "689.1K", "structuredmerge/structuredmerge-ruby"),
  row("rspec-stubbed_env", "591.3K", "galtzo-floss/rspec-stubbed_env"),
  row(
    "rspec-block_is_expected",
    "587.6K",
    "galtzo-floss/rspec-block_is_expected",
  ),
];

export const top10New: BoardRow[] = [
  row("turbo_tests2", "361.5K", "galtzo-floss/turbo_tests2"),
  row("kettle-rb", "144.5K", "kettle-dev/kettle-rb"),
  row("kettle-family", "136.4K", "kettle-dev/kettle-family"),
  row("kettle-ndjson", "135.4K", "kettle-dev/kettle-ndjson"),
  row("kettle-gha-pins", "134K", "kettle-dev/kettle-gha-pins"),
  row("runtime_groups", "61.9K", "galtzo-floss/runtime_groups"),
  row("token-resolver", "47.4K", "kettle-dev/token-resolver"),
  row("kettle-wash", "42.2K", "kettle-dev/kettle-wash"),
  row("kettle-changelog", "42.1K", "kettle-dev/kettle-changelog"),
  row("nomono", "41.4K", "kettle-dev/nomono"),
];

export const groups: BoardGroup[] = [
  { id: "top", label: "Top 24", rows: top24 },
  { id: "new", label: "Top 10 New", rows: top10New },
];

// Per-gem stats for a docs header. Numbers stay numbers so they can shorten.
export const oauth2Stats: BoardRow[] = [
  { label: "oauth2 stars", value: 2181 },
  { label: "oauth2 downloads", value: 290_000_000 },
];
