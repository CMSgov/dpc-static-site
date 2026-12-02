---
layout: api-docs
page_title: "Migrating to v3"
seo_title: "Migrating to DPC API v3"
description: "Breaking changes, new features, and step-by-step instructions for moving a DPC API v1 integration to v3."
in-page-nav: true
---

# {{ page.page_title }}

DPC API v3 introduces some breaking changes from v1. This guide will help you understand and implement the necessary updates to your integration. 

One of the biggest changes in v3 is that all resources now follow the [HL7® FHIR® R4](https://hl7.org/fhir/R4/) structure, which may require updates to how you parse and handle the data.

## Migration checklist

- [Change your base URL](#base-url-changes-from-apiv1-to-apiv3) from `/api/v1` to `/api/v3`.
- [Change the JWT `aud` claim](#the-jwt-aud-claim-changes) to the v3 token URL.
- [Rebuild your `X-Provenance` header](#the-x-provenance-header-uses-the-r4-provenance-shape) in R4 format.
- [Rename `$add` and `$remove`](#add-and-remove-are-renamed-to-member-add-and-member-remove) to `$member-add` and `$member-remove`.
- [Replace `/Patient/{PATIENT_ID}/$everything` and `/Patient/{PATIENT_ID}/$export`](#single-patient-operations-are-removed) with a Group export.
- [Update your parsers](#claims-data-uses-r4-and-carin-blue-button) for R4 and CARIN Blue Button resources.
- [Stop matching on FHIR resource IDs](#resource-ids-dont-carry-over-from-v1). Match on MBI and claim control number instead.
- [Check your `_since` logic](#_since-has-a-new-date-floor) for the new date floor.
- [Update job status handling](#job-status-responses-are-simpler) for the new response format.
- Run a full, unfiltered v3 export once to rebuild your local history.

## Breaking changes

### Base URL changes from /api/v1 to /api/v3

Every endpoint uses the `/api/v3` path. There are no changes to the hostname.

```diff
- https://dpc.cms.gov/api/v1/Group/{GROUP_ID}/$export
+ https://dpc.cms.gov/api/v3/Group/{GROUP_ID}/$export
```

This also applies to URLs inside request bodies and responses, such as `Content-Location`, `output[].url` in the job manifest, and StructureDefinition profile URLs:

```diff
  "meta": {
    "profile": [
-     "https://dpc.cms.gov/api/v1/StructureDefinition/dpc-profile-patient"
+     "https://dpc.cms.gov/api/v3/StructureDefinition/dpc-profile-patient"
    ]
  }
```

If you store or compare any of these URLs, update them too.

### The JWT aud claim changes

The `aud` claim in the JWT you sign to get a bearer token must point to the v3 token endpoint. A v1 `aud` sent to `/api/v3/Token/auth` will be rejected.

```diff
  {
    "iss": "{CLIENT_TOKEN}",
    "sub": "{CLIENT_TOKEN}",
-   "aud": "https://dpc.cms.gov/api/v1/Token/auth",
+   "aud": "https://dpc.cms.gov/api/v3/Token/auth",
    "exp": {EXPIRATION_TIMESTAMP},
    "jti": "{JWT_ID}"
  }
```

### The X-Provenance header uses the R4 Provenance shape

Requests that create or change a Group still require an [`X-Provenance` attestation header]({{ '/api-documentation/attribution/attestation.html#build-the-x-provenance-header' | relative_url }}). In v3, the Provenance Resource in that header must be valid R4. Update the following three fields:

- `reason` is a list of CodeableConcepts, so each code moves inside a `coding` array.
- `agent.whoReference` is renamed `agent.who`.
- `agent.onBehalfOfReference` is renamed `agent.onBehalfOf`.

```diff
  {
    "resourceType": "Provenance",
    "meta": {
      "profile": [
-       "https://dpc.cms.gov/api/v1/StructureDefinition/dpc-profile-attestation"
+       "https://dpc.cms.gov/api/v3/StructureDefinition/dpc-profile-attestation"
      ]
    },
    "recorded": "{TIMESTAMP}",
    "reason": [
-     {
-       "system": "http://hl7.org/fhir/v3/ActReason",
-       "code": "TREAT"
-     }
+     {
+       "coding": [
+         {
+           "system": "http://hl7.org/fhir/v3/ActReason",
+           "code": "TREAT"
+         }
+       ]
+     }
    ],
    "agent": [
      {
        "role": [
          {
            "coding": [
              {
                "system": "http://hl7.org/fhir/v3/RoleClass",
                "code": "AGNT"
              }
            ]
          }
        ],
-       "whoReference": {
+       "who": {
          "reference": "Organization/{ORGANIZATION_ID}"
        },
-       "onBehalfOfReference": {
+       "onBehalfOf": {
          "reference": "Practitioner/{PRACTITIONER_ID}"
        }
      }
    ]
  }
```

### $add and $remove are renamed to $member-add and $member-remove

The Group membership operations use the names from the [Da Vinci Member Attribution (ATR)](https://hl7.org/fhir/us/davinci-atr/) implementation guide. Each request body is unchanged between v1 and v3.

```diff
- POST /api/v1/Group/{GROUP_ID}/$add
+ POST /api/v3/Group/{GROUP_ID}/$member-add

- POST /api/v1/Group/{GROUP_ID}/$remove
+ POST /api/v3/Group/{GROUP_ID}/$member-remove
```

### Single-patient operations are removed

v3 has no direct equivalent for `/Patient/{PATIENT_ID}/$everything` or `/Patient/{PATIENT_ID}/$export`. All claims data now comes from `/Group/{GROUP_ID}/$export`.

If you used `$everything` to fetch one patient's history synchronously, update your workflow to export the patient's Group and filter by MBI. To keep files small, combine `_type` with `_since`.

```diff
- GET /api/v1/Patient/{PATIENT_ID}/$everything
+ GET /api/v3/Group/{GROUP_ID}/$export?_type=ExplanationOfBenefit,Patient,Coverage
```

This is a change from a synchronous response (`200 OK` with a Bundle) to an asynchronous job (`202 Accepted`, then poll `Content-Location`). See [Export Data]({{ '/api-documentation/export-data.html' | relative_url }}) for the full job flow.

### Claims data uses R4 and CARIN Blue Button

v1 returned STU3 resources from Beneficiary FHIR Data (BFD) v1. v3 returns R4 resources that follow the [CARIN Blue Button](https://hl7.org/fhir/us/carin-bb/) implementation guide. If you parse Patient, Coverage, or ExplanationOfBenefit fields by path, expect to update those paths.

For a full list of field changes, refer to the **R3 Diff** tab of each Resource Content panel in the FHIR documentation:
- [ExplanationOfBenefit](https://hl7.org/fhir/R4/explanationofbenefit.html#resource)
- [Patient](https://hl7.org/fhir/R4/patient.html#resource)
- [Coverage](https://hl7.org/fhir/R4/coverage.html#resource)

### Error responses

In v3, all error responses contain an R4 [OperationOutcome](https://hl7.org/fhir/R4/operationoutcome.html) in the response body.

```json
{
  "resourceType": "OperationOutcome",
  "issue": [
    {
      "severity": "error",
      "code": "invalid",
      "diagnostics": "Error message here"
    }
  ]
}
```

### Extension and code system URLs changed

Extension and code system URLs now use a `StructureDefinition` or `CodeSystem` path named after the source data element. If you read extensions by URL, update your lookups.

```diff
- https://bluebutton.cms.gov/resources/variables/nch_near_line_rec_ident_cd/
+ https://bluebutton.cms.gov/fhir/StructureDefinition/CLM-NRLN-RIC-CD
```

```diff
- https://bluebutton.cms.gov/resources/variables/nch_near_line_rec_ident_cd
+ https://bluebutton.cms.gov/fhir/CodeSystem/CLM-NRLN-RIC-CD
```

### Resource IDs don't carry over from v1

{% include alert.html variant="warning" heading="Don't use FHIR IDs to match resources between versions" text="<code>Patient.id</code>, <code>Coverage.id</code>, and <code>ExplanationOfBenefit.id</code> in v3 don't match v1. The ID ranges can overlap, so a v3 ID may point to a different record in v1." classNames="measure-6" %}

- **To match patients:** use the Medicare Beneficiary Identifier (MBI) with the system `http://hl7.org/fhir/sid/us-mbi`. A Patient can carry more than 1 MBI. Each has a `period`, and the current one has no end date.
- **To match claims:** use the claim control number identifier (`CLM-CNTL-NUM`) on ExplanationOfBenefit.

If you only need v3 data going forward, the simplest path is to run a full v3 export and replace your v1 data instead of merging the two.

### _since has a new date floor

All v3 claims data was loaded in March 2026, so no v3 resource has a `lastUpdated` date before then. This changes what `_since` returns:

- A `_since` date on or after March 26, 2026 works as before and returns resources updated after that date.
- A `_since` date before March 26, 2026 returns all historical data for every patient in the Group, which is the same as leaving `_since` out.

After your first full v3 export, keep using the `transactionTime` from your last job as your next `_since`.

### Export returns final claims only by default

The v3 claims backend includes partially adjudicated claims from Medicare Shared Systems, which v1 never returned. To keep v1 behavior, v3 export excludes them.

`/Group/{GROUP_ID}/$export` returns ExplanationOfBenefit resources from:

- `NationalClaimsHistory`: fully adjudicated Part A and Part B claims
- `DDPS`: Part D prescription drug events

### Job status responses are simpler

`GET /api/v3/Jobs/{JOB_ID}` still returns `202 Accepted` while a job runs and `200 OK` with a manifest when it's done. Some fields are gone:

- No `Expires` header, and completed jobs no longer return `410 Gone` after 24 hours.
- No checksum or file-length extensions on `output[]` entries. Don't rely on them for integrity checks.
- `X-Progress` no longer reports a percentage.
- Errors are no longer NDJSON files. The `error` array points to `GET /api/v3/Jobs/{JOB_ID}/OperationOutcome`.
- File names in `output[].url` follow a different pattern. Use the URLs from the manifest as-is instead of building them.

Starting an export can also return `502 Bad Gateway` if the claims backend doesn't accept the job. Retry with backoff.

## New in v3

### Job errors as an OperationOutcome

`GET /api/v3/Jobs/{JOB_ID}/OperationOutcome` returns the errors for a job as a single R4 OperationOutcome, so you don't have to download and parse error files.

## Getting help

If something in your migration isn't covered here, contact the DPC team through [Support]({{ '/support.html' | relative_url }}) or email [{{ site.email }}](mailto:{{ site.email }}).
