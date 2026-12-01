# Menu import during the project image rollout

A compatible menu-import Worker owns remote downloads, Core uploads, and the private job checkpoint. Dashboard uses its current session Bearer on the importer endpoints.

## Onboarding publication

Set `VITE_MENU_IMPORT_PROJECT_IMAGES_ENABLED=true` only after the Worker and Core can stage images to project S3. The flag defaults to off. With it on, prepare the onboarding store's marketplace branding and menu before creating the store or writing its catalog. A late menu uses the same preparation before adding anything to an existing catalog. Any image still pending blocks that publication. Existing website, uploaded, and other non-marketplace media follow their original paths.

Use `business.logoSource`, `business.coverSource`, and `menu.provider` when supplied. DoorDash uses exactly `img.cdn4dd.com`, and Uber Eats uses exactly `tb-static.uber.com`. With explicit marketplace provenance, a mismatched or unknown HTTPS host leaves the image pending. An older record without provenance uses those exact hosts to identify marketplace images. Branding provenance only applies to the originally seeded URL. An existing store's changed branding wins. Builder uses the saved business logo and omits marketplace originals while the flag is on.

Deduplicate by the original URL and send at most ten entries per `POST /api/import/onboarding/images`. The batch may mix providers. Checkpoint only a confirmed `stored` response whose URL is exactly `https://cloud-assets.orderingplus.com/image/upload/<project>/<64hex>/1.<jpeg|jpg|png|webp|avif>` for the current project, without query, fragment, credentials, or port. Revalidate saved checkpoint URLs on resume. Keep confirmed URLs across retries, and use them only in write payloads. A pause, unavailable service, invalid response, or pending item never substitutes a legacy URL for the affected image.

## Connect

Send `POST /api/import/{source}?async=true` on the existing importer routes. A synchronous `200` with a confirmed success uses the existing flow. For `202`, poll `GET /api/import/jobs/{id}` with `project` and `orderingApiBaseUrl`. Only a confirmed job outcome reports the stores updated. Show image progress as the counts of distinct source URLs reported by the Worker.

Resume `MENU_IMPORT_IMAGES_PENDING` and failed jobs whose images are complete using `POST /api/import/jobs/{id}/retry` with the same project and API base. This covers Sync failures and rate limits, including zero applied stores. Process `appliedCount` and `partialFailures` as cumulative job results. The service skips confirmed stores on retry. Poll again for `202` and `409`, and end the job flow on `404` or `410`. After transport loss, check the job status using its existing ID. A known job never starts a second extraction through Retry.

The server owns the private checkpoint and its 24-hour expiry. Browser run data uses a job ID, destination scope, timestamp, and existing safe run summary to reopen a job within 24 hours. It does not store the checkpoint or a Bearer.
