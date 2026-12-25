# Live data reliability — first functional pass

Confirmed by source review: market errors with zero successful quotes previously scheduled no refresh; PI marked partial batches ready and ignored a valid local quote when its main row price was null. Replaced duplicate refresh effects with one shared hook, retained unexpired cached prices, scheduled partial/empty retry and honored server backoff. Added inventory authorization-scope guard and bounded retry. No financial formula, actual inventory inclusion policy or visual redesign changed. Missing market side remains unknown (no synthetic price). Current private account behavior and real response headers still require user-browser verification.

References: https://developers.eveonline.com/docs/services/esi/best-practices/ and https://developers.eveonline.com/docs/services/esi/pagination/x-pages/ .

Second pass: Design previously mixed the edited draft allocation with component graphs from saved active plans when forming blueprint requests. A shared draft scenario now calculates all requests from one stock budget; saved portfolio remains independent. Inventory with mismatched station ID is no longer relabeled. Existing loose personal hangar policy remains unchanged; container/corporate assets and real authorization are outside this patch.
