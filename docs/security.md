# Security Notes

> Future-phase note: these controls describe the intended broader platform posture. Phase 1 remains frontend-only and should still avoid unnecessary collection or persistence of sensitive data.

## Baseline Controls

- Provider credentials remain on the backend.
- Client integrations send only the minimum context required.
- Tenant boundaries must be explicit in storage, logs, and authorization.
- Rate limiting and abuse controls belong at the API edge.

## Data Handling

- Avoid sending unnecessary personal data to model providers.
- Classify, minimize, and retain telemetry intentionally.
- Prefer redaction of sensitive fields before logging or analytics export.

## Engineering Checklist

- Threat-model material new features.
- Review dependency and secret exposure risk in every release.
- Rotate credentials after suspected exposure.
- Document security-relevant configuration changes.

For coordinated vulnerability reporting, see [SECURITY.md](../SECURITY.md).
