---
Description: This document contains guidelines for the API of the Lonestone project.
Globs: apps/api/*
---

# API Guidelines

## Stack

- NestJS
- TypeScript
- MikroORM
- Zod
- Swagger/OpenAPI
- Better Auth

## Architecture

### Module Structure

Each feature should be organized as a NestJS module with the following structure:

```
modules/feature-name/
├── feature-name.module.ts     # Module definition
├── feature-name.controller.ts # HTTP endpoints
├── feature-name.service.ts    # Business logic
├── feature-name.entity.ts     # Database entities
└── contracts/                 # DTOs and validation schemas
    └── feature-name.contract.ts
```

### Naming Conventions

- **Files**: Use kebab-case for filenames (e.g., `user-profile.service.ts`)
- **Classes**: Use PascalCase for class names (e.g., `UserProfileService`)
- **Methods**: Use camelCase for method names (e.g., `getUserProfile`)
- **Variables**: Use camelCase for variable names (e.g., `userProfile`)
- **Constants**: Use UPPER_SNAKE_CASE for constants (e.g., `MAX_USERS`)
- **Interfaces/Types**: Use PascalCase prefixed with 'I' for interfaces (e.g., `IUserProfile`)
- **Enums**: Use PascalCase for enum names (e.g., `UserRole`)

## API Design

To create a new module, you can use the following command:

```bash
pnpm generate:module --name=module-name
```
It's generated with the following files:

- `__name__.controller.ts`
- `__name__.service.ts`
- `__name__.entity.ts`
- `__name__.module.ts`
- `contracts/__name__.contract.ts`
- `tests/__name__.controller.spec.ts`

### Controllers

- Use decorators from NestJS for route definition
- Group related endpoints under the same controller
- Use versioning when making breaking changes
- Use proper HTTP methods:
  - `GET` for retrieving data
  - `POST` for creating resources
  - `PUT` for full updates
  - `PATCH` for partial updates
  - `DELETE` for removing resources

### Request Validation

- Use Zod schemas for request validation
- Define schemas in the contracts directory
- Use `TypedBody`, `TypedParam`, and other typed decorators from `@lonestone/nzoth/server`
- Export types from schemas using `z.infer<typeof schema>`
- Use `.meta()` to add OpenAPI documentation metadata to schemas

#### Schema Definition Best Practices

**Why use `.meta()`?**
- `.meta()` adds OpenAPI/Swagger documentation metadata to your Zod schemas
- This metadata is automatically used by `@lonestone/nzoth/server` to generate API documentation
- It provides better developer experience with auto-generated OpenAPI specs
- The metadata includes title, description, examples, and other OpenAPI-specific information

**Schema Structure:**
- Start with basic validation rules (type, length, format, etc.)
- Add `.meta()` for documentation purposes
- Export the inferred type for TypeScript usage
- Use descriptive names that indicate the purpose (e.g., `createUserSchema`, `updateUserSchema`)

Example:
```typescript
import { z } from 'zod'

// Basic schema with validation rules
export const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email format'),
  age: z.number().min(18, 'User must be at least 18 years old').optional(),
}).meta({
  title: 'Create User',
  description: 'Schema for creating a new user account',
  examples: [
    {
      name: 'John Doe',
      email: 'john.doe@example.com',
      age: 25
    }
  ]
})

// Export the inferred type for TypeScript usage
export type CreateUserInput = z.infer<typeof createUserSchema>

// Controller usage
@TypedController('user')
export class UserController {
  @TypedRoute.Post('', createUserSchema)
  async createUser(@TypedBody(createUserSchema) body: CreateUserInput) {
    // Implementation
  }
}
```

#### Common Schema Patterns

**Create vs Update Schemas:**
```typescript
// Base schema for common fields
const userBaseSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
})

// Create schema (all fields required)
export const createUserSchema = userBaseSchema.meta({
  title: 'Create User',
  description: 'Create a new user account'
})

// Update schema (all fields optional)
export const updateUserSchema = userBaseSchema.partial().meta({
  title: 'Update User',
  description: 'Update an existing user account'
})
```

**Response Schemas:**
```typescript
export const userResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  createdAt: z.date(),
  updatedAt: z.date(),
}).meta({
  title: 'User Response',
  description: 'User data returned by the API'
})
```

### Response Formatting

- Use consistent response formats
- Return typed responses using Zod schemas
- Document responses with OpenAPI annotations

### Error Handling

- Use NestJS exceptions for error handling
- Return appropriate HTTP status codes
- Provide meaningful error messages
- Use exception filters for global error handling

## Database

### Entities

- Use MikroORM decorators for entity definition
- Follow single responsibility principle
- Use UUIDs for primary keys
- Include audit fields (createdAt, updatedAt)
- Define proper indexes for performance
- Use appropriate relationships (OneToMany, ManyToOne, etc.)

Example:
```typescript
@Entity({ tableName: 'user' })
export class User {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  @Index()
  name!: string

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}
```

### Queries

- Use the EntityManager for database operations
- Use transactions for operations that modify multiple entities
- Optimize queries for performance
- Use pagination for large result sets

## Authentication & Authorization

- Use Better Auth for authentication
- Use guards for protecting routes
- Use decorators for role-based access control
- Validate user permissions in services

Example:
```typescript
@Controller('admin/users')
@UseGuards(AuthGuard)
export class UserController {
  // Protected endpoints
}
```

## Documentation

- Use Swagger/OpenAPI for API documentation
- Document all endpoints, parameters, and responses
- Use tags to group related endpoints
- Provide examples for request and response bodies

## Testing

- Write unit tests for services
- Write integration tests for controllers
- Use Jest for testing
- Mock external dependencies
- Jest runs `*.controller.spec.ts` with the e2e setup (see `src/test/test-access.utils.ts` for access tests) and every other `*.spec.ts` as a unit test

## Assistant (Claude)

- Assistant tools read data through the API's own HTTP routes (`assistant-tools.ts`, loopback with the user's session cookie), never through the services: access rights live in `AuthGuard` and the controllers.
- The Claude client is `AssistantClaudeClient`, the only place that calls the SDK; tests replace it, so CI never calls Claude. It creates an SDK client per call with the key it is given: never cache one, accounts can have their own key.
- Keys (`assistant-api-key.ts`, `AssistantApiKeyService`): an answer resolves its `AssistantCredential` once (`AssistantService.getAccess`) and uses it for all its calls. A personal key is stored only encrypted (AES-256-GCM, account id as additional data), is never returned or logged, and is never replaced by the common key when Anthropic refuses it. Usage rows carry `keySource`; only `common` rows count in the limits. Anything that writes the conversation or changes the key goes through `AssistantAccountLock`. Sentry events are scrubbed of `sk-ant-...` strings (`src/sentry-scrub.ts`).
- History is append-only and sent back unchanged: never edit or delete stored messages, and keep the system prompt and tool list constant (prompt cache, thinking blocks bound to them). Per-turn data (today's date) goes in a second text block of the stored user message, not in a mid-conversation `system` message: a `system` message must be followed by an `assistant` turn, so a turn left without an answer (disconnect, error) would make every later request a 400.
- A model call cancelled or failed mid-stream is still billed: its usage is recorded from the partial message (`AssistantModelCallError`).
- One running answer per account is an in-memory lock (`AssistantAccountLock`): it assumes a single API process. Running several instances needs a database lock first.
- Write actions (`assistant-actions.ts`, `AssistantActionService`): a write tool only stores a proposal (`assistant_action`); Lonard data is written by the action's steps when the user confirms, through the HTTP routes with the confirming request's cookie. Add an action type with `defineAssistantAction` in its own file under `assistant/actions/`, listed in `ASSISTANT_ACTION_DEFINITIONS` (`assistant-action-definitions.ts`, apart from `assistant-actions.ts` to avoid an import cycle): a strict payload schema (`authUser`, `role` and `createdBy` are refused at any depth anyway), `prepare` (reads the data and builds the card and the snapshot compared on confirmation; never from model text) and ordered `steps`. A step that sets a value the payload may not (`createdBy` for a management transfer) reads it from the API in the step, as `create_member` does.
- Preference actions apply to the session user only: the id in the `PATCH /users/:id/...` path is read from `GET /users/me/preferences`, never taken from the payload (`AuthGuard` lets an administrator change any account).
- Edit and delete actions (`assistant/actions/action-helpers.ts`): an edit takes `changes: [{ field, value }]` (only the changed fields, values as strings, `""` clears), so the card shows old and new values and the PATCH sends only those fields. Avoid `['string', 'null']` in tool schemas: strict tools have a limit on union-typed parameters across the whole tool list. Birthdays and wedding anniversaries are derived data: change the member's birth date or the spouse relation's start date, never the event.
- Status changes of an action are conditional `nativeUpdate`s (`WHERE status = 'pending'`), so that two confirmations cannot both run it. Outcomes the model was not told yet go into the next user message as a `[Lonard] ` text block (hidden from the displayed conversation), never into an earlier message.
