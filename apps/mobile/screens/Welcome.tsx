import React, { useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bubble, Copy, Dots, Drift, Title, useLook } from "../kit";
import { Mark } from "./Arrival";

const pages = [
  {
    title: "What if the places you loved could remember you too?",
    body: "Storyview is a scrapbook of places and the people you were in them. Come back when you want to. Nothing here will call for you.",
    art: require("../assets/river/bench.jpg"),
  },
  {
    title: "Boards hold memories. Memories hold everything.",
    body: "A photo, a voice, a letter, a song. Start with one small thing and add more whenever it returns to you.",
    art: require("../assets/river/hands.jpg"),
  },
  {
    title: "It stays with you",
    body: "Your memories are kept on this phone. There is no account and no feed. You can make a private backup when you’re ready.",
    art: require("../assets/river/boat.jpg"),
  },
];
export function Welcome({
  begin,
  sample,
  skip,
}: {
  begin: () => void;
  sample: () => void;
  skip: () => void;
}) {
  const { p, still } = useLook();
  const { width, height } = useWindowDimensions();
  const edge = useSafeAreaInsets();
  const [at, set] = useState(0);
  const list = useRef<FlatList>(null);
  const x = useRef(new Animated.Value(0)).current;
  const last = at === pages.length - 1;
  const go = (index: number) => {
    list.current?.scrollToIndex({ index, animated: !still });
    set(index);
  };
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: p.paper,
          paddingTop: edge.top + 8,
          paddingBottom: edge.bottom + 18,
          zIndex: 5,
        },
      ]}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: 22,
        }}
      >
        <Mark size={40} color={p.ink} />
        <Bubble label="Skip" press={skip} />
      </View>
      <Animated.FlatList
        ref={list}
        data={pages}
        horizontal
        pagingEnabled
        keyExtractor={(item) => item.title}
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
          useNativeDriver: true,
        })}
        onMomentumScrollEnd={(e) =>
          set(Math.round(e.nativeEvent.contentOffset.x / width))
        }
        renderItem={({ item, index }) => {
          const from = still ? 0 : 90;
          const drift = x.interpolate({
            inputRange: [-1, 0, 1].map((n) => (index + n) * width),
            outputRange: [from, 0, -from],
          });
          return (
            <View
              style={{
                width,
                paddingHorizontal: 30,
                justifyContent: "center",
                gap: 18,
              }}
            >
              <Animated.View
                style={{
                  alignItems: "center",
                  marginBottom: 14,
                  transform: [{ translateX: drift }],
                }}
              >
                <Drift>
                  <View
                    style={{
                      backgroundColor: "#FFF9EC",
                      padding: 12,
                      paddingBottom: 38,
                      borderRadius: 4,
                      transform: [{ rotate: index % 2 ? "3deg" : "-3deg" }],
                      boxShadow: "0 12px 26px #2a18082e",
                    }}
                  >
                    <Image
                      source={item.art}
                      accessible={false}
                      style={{
                        width: Math.min(width * 0.62, 300),
                        height: Math.min(height * 0.3, 280),
                      }}
                    />
                  </View>
                </Drift>
              </Animated.View>
              <Title size={29}>{item.title}</Title>
              <Copy style={{ fontSize: 17, lineHeight: 26 }}>{item.body}</Copy>
            </View>
          );
        }}
      />
      <View style={{ paddingHorizontal: 26, gap: 12 }}>
        <Dots count={pages.length} at={at} />
        <View style={{ height: 4 }} />
        {last ? (
          <>
            <Bubble kind="solid" label="Make my first board" press={begin} />
            <Bubble kind="soft" label="Look around a sample" press={sample} />
          </>
        ) : (
          <Bubble kind="solid" label="Next" press={() => go(at + 1)} />
        )}
      </View>
    </View>
  );
}
