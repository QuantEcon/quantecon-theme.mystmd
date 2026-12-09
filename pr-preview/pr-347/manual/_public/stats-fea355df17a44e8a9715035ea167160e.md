(tools/stats)=
# Site Traffic

```{note}
You will need your Google account added to the QuantEcon Analytics account
before any of these reports are visible to you.
```

[Google Analytics](https://analytics.google.com) reports site traffic for the QuantEcon
websites. The main site and each lecture series report to their own GA4 property under the
QuantEcon account, so select the property for the site you are interested in before
reading any report.

To work out which property a given page reports to, view its page source and look for the
GA4 measurement ID — the `G-...` value passed to `gtag('config', ...)`. Measurement IDs are
public and are served with every page.

```{seealso}
{ref}`Dashboards <stats/dashboards>` covers QuantEcon's own status dashboards, which
report project health rather than site traffic.

[Lecture Build Status](../stats/lectures.md) reports whether each lecture site is building and executing.
```
