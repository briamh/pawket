import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { useEffect, useState } from 'react'

import { supabase } from './supabase'

// Receipt photos live in the private "receipts" bucket at <user_id>/<entry_id>.jpg.
// The entry's receipt_path syncs like any other field; the photo itself needs a connection.

const BUCKET = 'receipts'
const MAX_SIDE = 1600 // plenty to read a receipt, small enough to upload on mobile data

export const receiptPath = (userId: string, entryId: string) => `${userId}/${entryId}.jpg`

export type Photo = { uri: string; width: number; height: number }

/** Take or choose a photo. Null if the user backs out. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<Photo | null> {
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error('Camera is off for Pawket. Turn it on in Settings.')
  }
  const launch = source === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync
  const result = await launch({ mediaTypes: 'images' })
  return result.canceled ? null : result.assets[0]
}

/** Shrink to a JPEG and upload it, replacing any earlier photo at the same path. */
export async function uploadReceipt(path: string, photo: Photo) {
  // One side only, so the other keeps the photo's proportions.
  const side = photo.width >= photo.height ? { width: Math.min(MAX_SIDE, photo.width) } : { height: Math.min(MAX_SIDE, photo.height) }
  const image = await ImageManipulator.manipulate(photo.uri).resize(side).renderAsync()
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true })
  const bytes = Uint8Array.from(atob(base64 ?? ''), (c) => c.charCodeAt(0))
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: true })
  if (error) throw new Error('The receipt needs internet to upload. Try again when you’re online.')
}

/** Best effort: a leftover file only costs a little storage. */
export const deleteReceipt = (path: string) => supabase.storage.from(BUCKET).remove([path]).then(() => {})

/** Short-lived links to show private receipt photos. Missing while offline. */
export function useReceiptUrls(paths: string[]) {
  const key = paths.join('|')
  const [urls, setUrls] = useState<Partial<Record<string, string>>>({})
  useEffect(() => {
    if (!key) return
    supabase.storage
      .from(BUCKET)
      .createSignedUrls(key.split('|'), 60 * 60)
      .then(({ data }) => setUrls(Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])))))
  }, [key])
  return urls
}
