# Security Specification

## Data Invariants
- A chat can only be read, updated, or deleted by the user whose UID matches the `ownerId`.
- An update to a chat cannot change its `ownerId` or `createdAt` fields.
- A message cannot exist without a valid chat ID that belongs to the user.
- A message can only be read, created, or deleted if the user is the owner of the parent chat. Updates are not permitted to messages (append-only chat history).

## The "Dirty Dozen" Payloads
1. Create Chat - Unauthenticated
2. Create Chat - Missing Required Fields (title)
3. Create Chat - ownerId mismatch
4. List Chats - Unauthenticated
5. List Chats - Incorrect where clause (delegating to client)
6. Update Chat - Modifying ownerId
7. Update Chat - Modifying createdAt
8. Update Chat - Unauthorized User
9. Create Message - Unauthorized user (doesn't own parent chat)
10. Update Message - Attempting to modify message text (should deny all)
11. Read Message - Unauthorized user (doesn't own parent chat)
12. Create Message - Without valid required fields (text missing)

## The Test Runner
A complete `firestore.rules.test.ts` file will verify these invariants.
