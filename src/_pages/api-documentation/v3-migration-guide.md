---
layout: api-docs
page_title: "Migrating to v3"
seo_title: "Migrating to v3"
description: "Update your DPC API v1 integration for v3 and run your first v3 export."
in-page-nav: true
---

# {{ page.page_title }}

DPC API v3 introduces major changes from v1, including the move from STU3 to [HL7® FHIR® R4](https://hl7.org/fhir/R4/). v3 further aligns with FHIR standards and provides more timely access to Medicare claims data.

This guide will help you understand what changed and make the necessary updates for your integration.

## Migration checklist

- Switch to the [v3 base URL](#api-base-url).
- Set the [JWT aud claim](#jwt-audience) to the v3 token URL for your environment.
- Use R4 Provenance in the [X-Provenance header](#x-provenance-attestation).
- Replace `$add` and `$remove` with [$member-add and $member-remove](#group-membership-operations).
- Replace single-patient export calls with [Group exports](#replace-single-patient-requests-with-group-exports).
- Update your polling and download code for the [v3 export manifest](#export-job-status-and-manifest).
- Update your parser for [R4 claims resources](#claims-resource-formats).
- Check which identifiers you can use to [match patients and claims](#resource-ids-across-versions) across versions.
- Run a [full v3 export](#run-your-first-v3-export) for each Group before you resume incremental exports.

## What changed

### API base URL

Replace `/api/v1` with `/api/v3` in your API configuration. Keep the hostname for your environment.

<div class="no-copy" markdown="1">

```diff
- https://sandbox.dpc.cms.gov/api/v1/Group/{GROUP_ID}/$export
+ https://sandbox.dpc.cms.gov/api/v3/Group/{GROUP_ID}/$export
```

</div>

Update any versioned URLs you store or compare, such as the URL in a resource's `meta.profile` array.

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

### JWT audience

Before signing your JSON Web Token (JWT), set its `aud` claim to the full v3 token URL for your environment.

<div class="no-copy" markdown="1">

```diff
  {
    "iss": "{CLIENT_TOKEN}",
    "sub": "{CLIENT_TOKEN}",
-   "aud": "https://sandbox.dpc.cms.gov/api/v1/Token/auth",
+   "aud": "https://sandbox.dpc.cms.gov/api/v3/Token/auth",
    "exp": {EXPIRATION_UNIX_TIME},
    "jti": "{JWT_ID}"
  }
```

</div>

See [Get a bearer token]({{ '/api-documentation/get-bearer-token.html' | relative_url }}) for the full token request.

### X-Provenance attestation

When you create or update a Group, send an R4 Provenance resource in the `X-Provenance` header.

- Set `meta.profile` to the v3 attestation profile URL.
- Move each `reason` object's `code` and `system` into the `coding` array.
- Rename `agent.whoReference` to `agent.who`.
- Rename `agent.onBehalfOfReference` to `agent.onBehalfOf`.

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
    "recorded": "{RECORDED_DATETIME}",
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

See the [v3 attestation template]({{ '/api-documentation/attribution/attestation.html#build-the-x-provenance-header' | relative_url }}) for the complete header value.

### Group membership operations

Replace `$add` with `$member-add` and `$remove` with `$member-remove` in your request URLs. Keep the request bodies. Send the [R4 `X-Provenance` header](#x-provenance-attestation) with `$member-add` requests.

<div class="no-copy" markdown="1">

```diff
- POST /api/v1/Group/{GROUP_ID}/$add
+ POST /api/v3/Group/{GROUP_ID}/$member-add

- POST /api/v1/Group/{GROUP_ID}/$remove
+ POST /api/v3/Group/{GROUP_ID}/$member-remove
```

</div>

The Group membership operations use the names from the [Da Vinci Member Attribution (ATR)](https://hl7.org/fhir/us/davinci-atr/) implementation guide.

### Replace single-patient requests with Group exports

In v1, `$everything` returned a patient's history in the response body. In v3, you start a Group export, poll the job status, and download the exported files.

To retrieve a single patient's history:

1. Export a Group that includes the patient.
2. Find the Patient resource by its Medicare Beneficiary Identifier (MBI).
3. Use its `Patient/{PATIENT_ID}` reference to find the patient's Coverage and ExplanationOfBenefit resources.

<div class="no-copy" markdown="1">

```diff
- GET /api/v1/Patient/{PATIENT_ID}/$everything
- GET /api/v1/Patient/{PATIENT_ID}/$export
+ GET /api/v3/Group/{GROUP_ID}/$export
```

</div>

### Claims resource formats

DPC v3 replaces STU3 resources with R4 resources that follow the [CARIN Blue Button](https://hl7.org/fhir/us/carin-bb/) implementation guide. If your integration reads Patient, Coverage, or ExplanationOfBenefit fields by path, check which paths changed in R4.

Select the **R3 Diff** tab in each resource's documentation to compare STU3 and R4:

- [ExplanationOfBenefit](https://hl7.org/fhir/R4/explanationofbenefit.html#resource){: target="_blank"}
- [Patient](https://hl7.org/fhir/R4/patient.html#resource){: target="_blank"}
- [Coverage](https://hl7.org/fhir/R4/coverage.html#resource){: target="_blank"}

Use the [sample export files]({{ '/dpc-data.html#sample-files' | relative_url }}) to check how your integration reads the R4 resources.

### Error responses

DPC v3 uses [OperationOutcome](https://hl7.org/fhir/R4/operationoutcome.html) resources to describe errors. The `issue` array contains severity, code, and issue details.

<div class="no-copy" markdown="1">

```json
{
  "resourceType": "OperationOutcome",
  "issue": [
    {
      "severity": "error",
      "code": "invalid",
      "diagnostics": "'_since' query parameter cannot be a future date"
    }
  ]
}
```

</div>

### Extension and code system URLs

Compare the URLs in your code with those in a v3 export. In the examples below, extension URLs use `/StructureDefinition/` and code system URLs use `/CodeSystem/`.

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

### Resource IDs across versions

{% include alert.html variant="warning" heading="Don't use FHIR IDs to match resources between versions" text="<code>Patient.id</code>, <code>Coverage.id</code>, and <code>ExplanationOfBenefit.id</code> in v3 don't match v1. The ID ranges can overlap, so a v3 ID may point to a different record in v1." classNames="measure-6" %}

- **To match patients**, use the MBI in `Patient.identifier` with the system `http://hl7.org/fhir/sid/us-mbi`. A patient can have multiple MBIs. A patient's current MBI has no `period.end`.
- **To match claims**, find the v3 claim control number in `ExplanationOfBenefit.identifier` with the system `https://bluebutton.cms.gov/identifiers/CLM-CNTL-NUM`. Confirm that your v1 data has the corresponding value before matching claims across versions.

To rebuild your local dataset with v3 data, [run a full v3 export](#run-your-first-v3-export).

### Updates to _since

The `_since` parameter filters against a resource's `lastUpdated` timestamp, not the claim's service date.

- If you set `_since` to a date before March 26, 2026, DPC returns all available history for the requested resource types.
- If you set `_since` to March 26, 2026 or later, DPC returns resources updated after the specified timestamp.

For [incremental exports]({{ '/api-documentation/export-data/how-to-filter.html#the-_since-parameter' | relative_url }}), set `_since` to the `transactionTime` from your last successful v3 export for that Group.

The `_since` filter applies to every patient in the Group. To retrieve the full history of newly added patients, export without `_since`.

### Export job status and manifest

While the job is running, DPC returns `202 Accepted`. When the job is complete, DPC returns `200 OK` and includes the manifest in the response body.

- Stop expecting an `Expires` header or a `410 Gone` response after 24 hours.
- Use the HTTP status to determine whether the job is still running. `X-Progress` no longer reports a percentage.
- Remove checks that depend on the v1 checksum and file-length extensions in `output[]`.
- Download files from `output[].url`. The file naming pattern changes in v3.
- If the manifest has an `error` entry, fetch its URL and read the `issue` array in the returned R4 [OperationOutcome](#error-responses).

If you receive a `502 Bad Gateway`, retry that request later. If you're polling a job, retry its status URL. See [export job status codes]({{ '/api-documentation/export-data.html#check-status-of-the-export-job' | relative_url }}).

## Run your first v3 export

1. Start a [Group export]({{ '/api-documentation/export-data.html#initiate-the-export' | relative_url }}) without `_since` or `_type` to retrieve all available history and resource types. Run one Group at a time. If a job times out, retry the export before starting the next Group.
2. Download and process the files. Save the manifest's `transactionTime` for that Group after processing succeeds.
3. For the next incremental export, pass the Group's saved `transactionTime` as `_since`. Update the saved value after each successful incremental export.

## Getting help

For help with your migration, visit [DPC Support]({{ '/support.html' | relative_url }}) or email [{{ site.email }}](mailto:{{ site.email }}).
