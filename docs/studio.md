# Portfolio Studio guide

Sign in at `/admin/login` with the local owner password or the owner account provisioned in Supabase. See the [local setup](../README.md#start-editing-locally) for the generated password file. Each editor opens the latest saved draft.

| Task | Studio page |
| --- | --- |
| Edit biography, exhibition headline, availability or links | Global content |
| Edit titles, introductions and header images for the conventional routes | Public pages |
| Add or replace your portrait | Public pages → About → Owner photo. The 4:5 portrait sits to the left of the biography and above it on small screens. |
| Add a project | Projects → Add item. Set a unique lowercase slug, title, category and description. Set Visible to publish it and Featured to move it earlier on the Work page. Link the project slug to a room to display it in the exhibition. |
| Change colours and heading font | Appearance. Enter six-digit hex colours and choose a font. The preview reflects the current colours. |
| Add or replace images | Use **Upload image** or **Choose from media library** in the image field. You can also paste an HTTPS URL. Uploads accept PNG, JPEG, WebP or AVIF files up to 4 MB. |
| Reuse uploaded files | Open Media library to preview uploads and copy their URLs. Files can be opened by anyone with the link. |
| Replace the résumé | Résumé → upload a PDF or choose one from the library, then publish. |
| Add certifications and awards | Certifications or Achievements. Include verified issuer and supporting link. |
| Change exhibition rooms | Exhibition. Add, hide or reorder rooms. Assign a project slug and destination. The rooms show 3D exhibits only. Project images stay on the portfolio pages. You can attach a GLB and set its position, rotation in radians and scale. |
| Change the room camera | Exhibition. Edit camera and target X/Y/Z, field of view, and transition duration. Open the private 3D preview to inspect the scene. Geometry positions follow the procedural room order. |
| Adjust motion | Animations. Enable or disable camera transitions. Visitors’ reduced-motion preferences take precedence. |
| Preview a draft | Save draft → Preview saved draft. The summary is owner-only. |
| Publish | Publish and confirm. Both public experiences read the new snapshot. Hidden projects and rooms, including rooms linked to hidden projects, are omitted from the public database row. |
| Restore | Revisions → expand a revision → Restore into draft. Review it before publishing. |
| Back up or migrate | Overview → Export JSON. Use Import content JSON, review the summary, apply it, and save. Inbox and Revisions have separate exports. Back up the local data folder or the hosted Supabase database and storage objects separately to preserve uploaded media. |

If another session saves first, Studio rejects a stale save. Reload Studio to open the latest draft before applying your edits. Store owner credentials securely and sign out on shared devices.
