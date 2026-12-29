<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Club persistence
- Initialize club state only after IndexedDB and legacy recovery reads finish; create a random club only on a proven empty, accessible store. Read failures must not overwrite existing data.
- Queue immutable save snapshots and atomically write primary, mirror and bounded history in IndexedDB; mirror to local storage without altering legacy payloads. Failed writes retain memory and surface a persistent alert.
- Restore historical clubs only through an explicit backup selection and confirmation, preserving the current save first. Sanitize damaged fields without generating replacement players.
