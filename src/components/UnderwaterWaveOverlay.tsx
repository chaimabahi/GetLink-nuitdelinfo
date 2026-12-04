import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

interface UnderwaterWaveOverlayProps {
  active: boolean;
}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

export function UnderwaterWaveOverlay({ active }: UnderwaterWaveOverlayProps) {
  const [masterOpacity] = useState(() => new Animated.Value(0));
  const [wave1X] = useState(() => new Animated.Value(0));
  const [wave2X] = useState(() => new Animated.Value(0));
  const [wave3Y] = useState(() => new Animated.Value(0));
  const [ripple1] = useState(() => new Animated.Value(0));
  const [ripple2] = useState(() => new Animated.Value(0));
  const [ripple3] = useState(() => new Animated.Value(0));
  const [rayShimmer] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active) {
      Animated.timing(masterOpacity, {
        toValue: 0,
        duration: 550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      return;
    }

    Animated.timing(masterOpacity, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const w1 = Animated.loop(
      Animated.sequence([
        Animated.timing(wave1X, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(wave1X, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const w2 = Animated.loop(
      Animated.sequence([
        Animated.timing(wave2X, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(wave2X, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const w3 = Animated.loop(
      Animated.sequence([
        Animated.timing(wave3Y, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(wave3Y, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const makeRippleLoop = (val: Animated.Value, delayMs: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delayMs),
          Animated.timing(val, {
            toValue: 1,
            duration: 1800,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const r1 = makeRippleLoop(ripple1, 0);
    const r2 = makeRippleLoop(ripple2, 600);
    const r3 = makeRippleLoop(ripple3, 1200);

    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(rayShimmer, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(rayShimmer, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    w1.start();
    w2.start();
    w3.start();
    r1.start();
    r2.start();
    r3.start();
    shimmerLoop.start();

    return () => {
      w1.stop();
      w2.stop();
      w3.stop();
      r1.stop();
      r2.stop();
      r3.stop();
      shimmerLoop.stop();
    };
  }, [active, masterOpacity, wave1X, wave2X, wave3Y, ripple1, ripple2, ripple3, rayShimmer]);

  const w1TranslateX = wave1X.interpolate({
    inputRange: [0, 1],
    outputRange: [-SCREEN_W * 0.16, SCREEN_W * 0.16],
  });
  const w2TranslateX = wave2X.interpolate({
    inputRange: [0, 1],
    outputRange: [SCREEN_W * 0.14, -SCREEN_W * 0.14],
  });
  const swellY = wave3Y.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 14],
  });
  const rayOpacity = rayShimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.12, 0.34],
  });

  const renderRipple = (anim: Animated.Value, size: number) => {
    const scale = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.25, 2.5],
    });
    const opacity = anim.interpolate({
      inputRange: [0, 0.25, 1],
      outputRange: [0, 0.65, 0],
    });
    return (
      <Animated.View
        style={[
          styles.rippleRing,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            opacity,
            transform: [{ scale }],
          },
        ]}
      />
    );
  };

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.overlay, { opacity: masterOpacity }]}
    >
      {/* Subtle underwater ambient tint */}
      <View style={styles.underwaterTint} />

      {/* Underwater light rays */}
      <Animated.View style={[styles.lightRayLeft, { opacity: rayOpacity }]} />
      <Animated.View style={[styles.lightRayRight, { opacity: rayOpacity }]} />

      {/* Circular wave propagation rings */}
      <View style={styles.rippleCenter}>
        {renderRipple(ripple1, 160)}
        {renderRipple(ripple2, 160)}
        {renderRipple(ripple3, 160)}
      </View>

      {/* Layered flowing blue waves across top & bottom */}
      <Animated.View
        style={[
          styles.waveBandTop,
          {
            transform: [{ translateX: w1TranslateX }, { translateY: swellY }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.waveBandMid,
          {
            transform: [{ translateX: w2TranslateX }, { translateY: swellY }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.waveBandBottom,
          {
            transform: [{ translateX: w1TranslateX }, { translateY: swellY }],
          },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    zIndex: 60,
  },
  underwaterTint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(14, 116, 144, 0.22)',
  },
  lightRayLeft: {
    position: 'absolute',
    top: -60,
    left: SCREEN_W * 0.12,
    width: 90,
    height: SCREEN_H * 0.75,
    backgroundColor: 'rgba(125, 211, 252, 0.25)',
    transform: [{ rotate: '14deg' }],
    borderRadius: 45,
  },
  lightRayRight: {
    position: 'absolute',
    top: -40,
    right: SCREEN_W * 0.14,
    width: 70,
    height: SCREEN_H * 0.65,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
    transform: [{ rotate: '-12deg' }],
    borderRadius: 35,
  },
  rippleCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rippleRing: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: 'rgba(125, 211, 252, 0.7)',
    backgroundColor: 'rgba(56, 189, 248, 0.06)',
  },
  waveBandTop: {
    position: 'absolute',
    top: -36,
    left: -SCREEN_W * 0.25,
    width: SCREEN_W * 1.5,
    height: 140,
    borderBottomLeftRadius: SCREEN_W * 0.7,
    borderBottomRightRadius: SCREEN_W * 0.6,
    backgroundColor: 'rgba(14, 165, 233, 0.22)',
  },
  waveBandMid: {
    position: 'absolute',
    top: SCREEN_H * 0.36,
    left: -SCREEN_W * 0.25,
    width: SCREEN_W * 1.5,
    height: 150,
    borderRadius: SCREEN_W * 0.75,
    backgroundColor: 'rgba(2, 132, 199, 0.18)',
  },
  waveBandBottom: {
    position: 'absolute',
    bottom: -44,
    left: -SCREEN_W * 0.25,
    width: SCREEN_W * 1.5,
    height: 165,
    borderTopLeftRadius: SCREEN_W * 0.65,
    borderTopRightRadius: SCREEN_W * 0.75,
    backgroundColor: 'rgba(3, 105, 161, 0.26)',
  },
});
