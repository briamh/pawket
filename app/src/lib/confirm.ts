import { Alert, Platform } from 'react-native'

/** "Are you sure?" dialog. Only a Delete button is red. Resolves true if confirmed. */
export function confirm(title: string, message: string, action = 'Delete'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`))
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: action === 'Delete' ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]),
  )
}
