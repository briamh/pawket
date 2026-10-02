import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const DOWN = { damping: 15, stiffness: 420 }
const UP = { damping: 7, stiffness: 320 } // a little overshoot, like a squishy toy

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; squish?: number }

/** A Pressable that squishes while held and springs back when let go. Never delays the press. */
export function Bouncy({ style, squish = 0.94, onPressIn, onPressOut, ...props }: Props) {
  const scale = useSharedValue(1)
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  return (
    <AnimatedPressable
      {...props}
      style={[style, animated]}
      onPressIn={(e) => {
        scale.set(withSpring(squish, DOWN))
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, UP))
        onPressOut?.(e)
      }}
    />
  )
}
