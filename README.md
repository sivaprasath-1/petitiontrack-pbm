# PetitionTrack PBM

## Firebase setup

1. Enable Email/Password sign-in in Firebase Authentication and create a Firestore database and Storage bucket.
2. Keep the Firebase web configuration in the ignored `.env` file using the `VITE_FIREBASE_*` keys.
3. Create each staff account in Firebase Authentication, then create `users/{uid}` with `name`, `email`, `role` (`sub_collector`, `clerk`, or `official`), `designation`, and `active: true`.
4. Deploy the included security rules (`firebase.json`, `firestore.rules`, and `storage.rules`) to the configured Firebase project.
5. Run `npm run build` to create the production app.

The public tracker reads only documents from `public_tracker`; internal petition records, audit logs, and uploaded files require an active staff account. Staff accounts must be provisioned by a Firebase administrator; the app does not expose public account creation.
