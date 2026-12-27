# The engine calls Taker.take by name.
-keep interface storyview.voice.Taker { *; }
-keepclassmembers class * implements storyview.voice.Taker { boolean take(short[]); }
-keep class storyview.voice.Engine { *; }
