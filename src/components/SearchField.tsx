import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Icon, useUiTheme } from "../ui";

export function SearchField({
  label,
  placeholder,
  value,
  onChange,
  onSubmit,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
}) {
  const { C, s } = useUiTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <View
        style={[
          s.input,
          {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingLeft: 14,
            paddingRight: 4,
            paddingVertical: 0,
          },
          focused && { borderColor: C.teal, backgroundColor: C.focus },
        ]}
      >
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        >
          <Icon
            name="search-outline"
            size={20}
            color={focused ? C.teal : C.muted}
          />
        </View>
        <TextInput
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={C.muted}
          value={value}
          maxLength={200}
          returnKeyType="search"
          underlineColorAndroid="transparent"
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 48,
            paddingVertical: 12,
            color: C.ink,
            fontSize: 16,
          }}
        />
        {value.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="清空搜索"
            onPress={() => onChange("")}
            style={({ pressed }) => [
              {
                width: 48,
                height: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 13,
              },
              pressed && { backgroundColor: C.pale },
            ]}
          >
            <Icon name="close-circle-outline" size={20} color={C.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
