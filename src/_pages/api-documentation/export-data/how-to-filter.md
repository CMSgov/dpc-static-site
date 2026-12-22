---
layout: api-docs
page_title: "How to Filter Claims Data"
seo_title: "How to Filter Claims Data"
description: "Learn how to filter Medicare claims data requests using the _since and _type parameters."
in-page-nav: true
---

# {{ page.page_title }}

DPC offers several query parameters to filter or specify the resources returned:
- **_since:** applies a date boundary to your request
- **_type:** limits your request to 1 or more specific resource types

Use parameters in the sandbox or production environment to speed up download times and reduce file size.

## The _since parameter

The `_since` parameter lets you filter for claims data last updated after a specified date. Dates must use the [FHIR instant format](https://hl7.org/fhir/R4/datatypes.html#instant). 

- Sample date: July 1, 2026 12:00 PM EST
- Formatted sample: `2026-07-01T12:00:00.000-05:00`

<div class="usa-alert usa-alert--warning usa-alert--no-icon">
    <div class="usa-alert__body">
                <p class="usa-alert__text text-bold">Requesting data from before 03/26/2026</p>
        <p class="usa-alert__text">The FHIR resources available using DPC were first created in March 2026. Regardless of the service date, no resources from DPC will have a lastUpdated date earlier than March 2026.</p>
        <p>If you specify a date prior to 03/26/2026 with the _since parameter, your request will include a large amount of additional historical data for your patients. Your request using _since with a date on or later than 03/26/2026 will include resources marked with appropriate lastUpdated dates.</p>
    </div>
</div>


We recommend running an unfiltered export for all historical data first, then using `_since` for incremental exports of new data. You can use `transactionTime` from your most recent job as the specified date.

### Using _since with /Group 

Using `_since` with `/Group` returns resources updated after the date you provide, for every patient in the Group. The same date applies to all patients, including patients you recently added to the Group. To get the full history for patients you've just added, export without `_since`.

If you leave out `_since`, the export returns all available data.

#### Example request using _since with /Group

The request below returns Patient resources updated since July 1, 2026, for every patient in the Group.

<div class="no-copy" markdown="1">

```http
GET /api/v3/Group/{GROUP_ID}/$export?_type=Patient&_since=2026-07-01T08:00:00.000-05:00
```

</div>

#### Example curl command using _since with /Group

```bash
curl 'https://sandbox.dpc.cms.gov/api/v3/Group/{GROUP_ID}/$export?_type=Patient&_since=2026-07-01T08:00:00.000-05:00' \
     -H "Authorization: Bearer $BEARER_TOKEN" \
     -H 'Accept: application/fhir+json' \
     -H 'Prefer: respond-async'
```

## The _type parameter 

The `_type` parameter lets you specify which resource types you'd like returned. Otherwise, making a `GET` request to start a job with the `/Group` endpoint will return all resource types.

### Using _type

You'll need to use commas when specifying multiple resource types. The examples below are curl requests to `/Group` using `_type`. 

#### Example request for 1 resource type

<div class="no-copy" markdown="1">

```http
GET /api/v3/Group/{GROUP_ID}/$export?_type=Patient
```

</div>

#### Example request for 2 resource types

<div class="no-copy" markdown="1">

```http
GET /api/v3/Group/{GROUP_ID}/$export?_type=ExplanationOfBenefit,Patient
```

</div>

#### Example curl command using _type

```bash
curl 'https://sandbox.dpc.cms.gov/api/v3/Group/{GROUP_ID}/$export?_type=ExplanationOfBenefit,Patient' \
     -H "Authorization: Bearer $BEARER_TOKEN" \
     -H 'Accept: application/fhir+json' \
     -H 'Prefer: respond-async'
```
