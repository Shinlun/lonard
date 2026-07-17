/**
 * Shared shapes for the frozen demo dataset. The committed JSON fixtures under
 * `demo-data/` follow these shapes, and `DemoSeeder` reads them back to restore
 * the demo environment. IDs are preserved so all foreign keys stay consistent;
 * media rows reference objects already present in the demo bucket.
 */

export interface MemberFixture {
  id: string
  firstName: string
  lastName: string
  birthName: string | null
  nickname: string | null
  birthDate: string | null
  deathDate: string | null
  gender: string
  email: string | null
  address: string | null
  city: string | null
  zip: string | null
  country: string | null
  phoneNumber: string | null
  avatarMediaId: string | null
  createdAt: string
  updatedAt: string
}

export interface MediaFixture {
  id: string
  type: string
  bucketName: string
  fileName: string
  thumbnailFileName: string | null
  mediumFileName: string | null
  width: number | null
  height: number | null
  uploadedById: string | null
  createdAt: string
  updatedAt: string
}

export interface RelationFixture {
  id: string
  type: string
  member1Id: string
  member2Id: string
  startedAt: string | null
  endedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface PostFixture {
  id: string
  title: string | null
  content: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string | null
  authorId: string | null
}

export interface PostMediaFixture {
  postId: string
  mediaId: string
}

export interface CommentFixture {
  id: string
  content: string
  postId: string
  authorId: string | null
  createdAt: string
  updatedAt: string | null
}

export interface ReactionFixture {
  id: string
  type: string
  postId: string | null
  commentId: string | null
  memberId: string
  createdAt: string
  updatedAt: string | null
}

export interface EventFixture {
  id: string
  title: string
  description: string | null
  startDate: string
  endDate: string
  createdAt: string
  allDay: boolean
  type: string
  recurrence: Record<string, unknown> | null
  public: boolean
  createdById: string
  relationId: string | null
  postId: string | null
}

export interface EventGuestFixture {
  eventId: string
  memberId: string
}

export interface DemoUserFixture {
  email: string
  name: string
  role: string
  memberId: string | null
}
