---
layout: api-docs
page_title: "Migrating to v3"
seo_title: "Migrating to v3"
description: "Breaking changes and step-by-step instructions for migrating to DPC API v3."
in-page-nav: true
---

# {{ page.page_title }}

DPC API v3 introduces some breaking changes from v1. This guide will help you understand and implement the necessary updates to your integration. 

All v3 resources use [HL7® FHIR® R4](https://hl7.org/fhir/R4/). v1 used STU3, so you may need to update how you parse resources.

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

<div class="no-copy" markdown="1">

```diff
- https://prod.dpc.cms.gov/api/v1/Group/{GROUP_ID}/$export
+ https://prod.dpc.cms.gov/api/v3/Group/{GROUP_ID}/$export
```

</div>

This also applies to URLs inside request bodies and responses, such as `Content-Location`, `output[].url` in the job manifest, and StructureDefinition profile URLs:

<div class="no-copy" markdown="1">

```diff
  "meta": {
    "profile": [
-     "https://dpc.cms.gov/api/v1/StructureDefinition/dpc-profile-patient"
+     "https://dpc.cms.gov/api/v3/StructureDefinition/dpc-profile-patient"
    ]
  }
```

</div>

If you store or compare any of these URLs, update them too.

### The JWT aud claim changes

The `aud` claim in the JWT you sign to get a bearer token must point to the v3 token endpoint. `/api/v3/Token/auth` will reject a JWT with a v1 `aud`.

<div class="no-copy" markdown="1">

```diff
  {
    "iss": "{CLIENT_TOKEN}",
    "sub": "{CLIENT_TOKEN}",
-   "aud": "https://prod.dpc.cms.gov/api/v1/Token/auth",
+   "aud": "https://prod.dpc.cms.gov/api/v3/Token/auth",
    "exp": {EXPIRATION_TIMESTAMP},
    "jti": "{JWT_ID}"
  }
```

</div>

### The X-Provenance header uses the R4 Provenance shape

Requests that create or change a Group still require an [`X-Provenance` attestation header]({{ '/api-documentation/attribution/attestation.html#build-the-x-provenance-header' | relative_url }}). In v3, the Provenance Resource in that header must be valid R4. Update the following three fields:

- `reason` is a list of CodeableConcepts, so each code moves inside a `coding` array.
- `agent.whoReference` is renamed `agent.who`.
- `agent.onBehalfOfReference` is renamed `agent.onBehalfOf`.

<div class="no-copy" markdown="1">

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

</div>

### $add and $remove are renamed to $member-add and $member-remove

The Group membership operations use the names from the [Da Vinci Member Attribution (ATR)](https://hl7.org/fhir/us/davinci-atr/) implementation guide. Each request body is unchanged between v1 and v3.

<div class="no-copy" markdown="1">

```diff
- POST /api/v1/Group/{GROUP_ID}/$add
+ POST /api/v3/Group/{GROUP_ID}/$member-add

- POST /api/v1/Group/{GROUP_ID}/$remove
+ POST /api/v3/Group/{GROUP_ID}/$member-remove
```

</div>

### Single-patient operations are removed

v3 has no direct equivalent for `/Patient/{PATIENT_ID}/$everything` or `/Patient/{PATIENT_ID}/$export`. All claims data now comes from `/Group/{GROUP_ID}/$export`.

If you used `$everything` to fetch one patient's history synchronously, export the patient's Group and filter the results by MBI. To keep files small, combine `_type` with `_since`.

<div class="no-copy" markdown="1">

```diff
- GET /api/v1/Patient/{PATIENT_ID}/$everything
+ GET /api/v3/Group/{GROUP_ID}/$export?_type=ExplanationOfBenefit,Patient,Coverage
```

</div>

Previously, `$everything` returned `200 OK` with a Bundle. Now, `$export` starts an asynchronous job which returns `202 Accepted`. You can poll the `Content-Location` URL until the job finishes. See [Export Data]({{ '/api-documentation/export-data.html' | relative_url }}) for the full job flow.

### Claims data uses R4 and CARIN Blue Button

v1 returned STU3 resources from Beneficiary FHIR Data (BFD) v1. v3 returns R4 resources that follow the [CARIN Blue Button](https://hl7.org/fhir/us/carin-bb/) implementation guide. If you parse Patient, Coverage, or ExplanationOfBenefit fields by path, expect to update those paths.

For a full list of field changes, see the **R3 Diff** tab of each Resource Content panel in the FHIR documentation:

- [ExplanationOfBenefit](https://hl7.org/fhir/R4/explanationofbenefit.html#resource)
- [Patient](https://hl7.org/fhir/R4/patient.html#resource)
- [Coverage](https://hl7.org/fhir/R4/coverage.html#resource)

### Error responses

In v3, every error response contains an R4 [OperationOutcome](https://hl7.org/fhir/R4/operationoutcome.html) in the response body.

<div class="no-copy" markdown="1">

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

</div>

### Extension and code system URLs changed

Extension and code system URLs now use a `StructureDefinition` or `CodeSystem` path named after the source data element. If you read extensions by URL, update your lookups.

<div class="no-copy" markdown="1">

```diff
- https://bluebutton.cms.gov/resources/variables/nch_near_line_rec_ident_cd/
+ https://bluebutton.cms.gov/fhir/StructureDefinition/CLM-NRLN-RIC-CD
```

</div>

<div class="no-copy" markdown="1">

```diff
- https://bluebutton.cms.gov/resources/variables/nch_near_line_rec_ident_cd
+ https://bluebutton.cms.gov/fhir/CodeSystem/CLM-NRLN-RIC-CD
```

</div>

### Resource IDs don't carry over from v1

{% include alert.html variant="warning" heading="Don't use FHIR IDs to match resources between versions" text="<code>Patient.id</code>, <code>Coverage.id</code>, and <code>ExplanationOfBenefit.id</code> in v3 don't match v1. The ID ranges can overlap, so a v3 ID may point to a different record in v1." classNames="measure-6" %}

- **To match patients:** use the Medicare Beneficiary Identifier (MBI), which has the system `http://hl7.org/fhir/sid/us-mbi`. A Patient can have more than 1 MBI. Each MBI has a `period`, and the current MBI has no end date.
- **To match claims:** use the ExplanationOfBenefit claim control number identifier, `CLM-CNTL-NUM`.

If you only need v3 data going forward, run a full v3 export and replace your v1 data, instead of merging the two.

### _since has a new date floor

All v3 claims data was loaded in March 2026, so no v3 resource has a `lastUpdated` date before then. This changes what `_since` returns:

- A `_since` date on or after March 26, 2026 works as before and returns resources updated after that date.
- A `_since` date before March 26, 2026 returns all historical data for every patient in the Group, which is the same as leaving `_since` out.

Since your first full v3 export will return all historical data, it may be large and slow. We recommend requesting one Group at a time. If a job times out, retry it before you start the next Group.

After your first full v3 export, use `transactionTime` from your last job as your next `_since` value.

### Export returns fully adjudicated claims

`/Group/{GROUP_ID}/$export` returns ExplanationOfBenefit resources for fully adjudicated claims from:

- `NationalClaimsHistory`: Part A and Part B claims
- `DDPS`: Part D prescription drug events

### Job status responses are simpler

`GET /api/v3/Jobs/{JOB_ID}` still returns `202 Accepted` while a job runs and `200 OK` with a manifest when it's done. Other parts of the response have changed:

- The response has no `Expires` header. Completed jobs no longer return `410 Gone` after 24 hours.
- `output[]` entries have no checksum or file-length extensions. Remove any integrity checks that use them.
- `X-Progress` no longer reports a percentage.
- Errors are no longer NDJSON files. The `error` array points to `GET /api/v3/Jobs/{JOB_ID}/OperationOutcome`. That endpoint returns all of the job's errors in a single R4 OperationOutcome.
- File names in `output[].url` follow a different pattern. Use the manifest URLs exactly as given, instead of building them manually.

The `$export` request can also return `502 Bad Gateway` if the claims backend rejects the job. Retry the request with exponential backoff.

## Getting help

For questions this guide doesn't answer, contact the DPC team through [Support]({{ '/support.html' | relative_url }}) or email [{{ site.email }}](mailto:{{ site.email }}).
